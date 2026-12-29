import argparse
import asyncio
import json
import os
import sys
import tempfile
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from itertools import zip_longest
from pathlib import Path
from urllib.parse import urlsplit

from src.ai.tokens import get_usage_snapshot
from src.ai.utils import parse_json_response
from src.models import profile_route_key
from src.orchestrator import HorizonOrchestrator
from src.processing.deduplication import deduplication_url_key
from src.processing.filtering import score_of
from src.scrapers.base import URL_IS_FALLBACK_KEY
from src.storage.manager import StorageManager

HERE = Path(__file__).resolve().parent
DIGEST_PROMPT = (HERE / "digest.md").read_text(encoding="utf-8")
STORIES_PROMPT = (HERE / "stories.md").read_text(encoding="utf-8")
RETENTION = timedelta(days=30)


def iso(moment):
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load(path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError as exc:
        raise ValueError(f"Corrupt file, fix or remove it: {path}") from exc


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{path.name}.tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
    os.replace(temp, path)


def url_hash(item):
    # Feeds add different tracking parameters to the same link, so hash the normalised URL.
    return sha256(repr(deduplication_url_key(str(item.url))).encode()).hexdigest()


def item_id(url_digest):
    return url_digest[:16]


def source_name(item):
    return item.metadata.get("feed_name") or "Hacker News"


def export(item, run_at):
    url = str(item.url)
    return {
        "id": item_id(url_hash(item)),
        "topic": item.processing.classification.profile,
        "title": item.title,
        "summary": item.processing.analysis.summary,
        "score": item.processing.analysis.score,
        "source": {
            "name": source_name(item),
            "domain": urlsplit(url).hostname.removeprefix("www."),
        },
        "url": url,
        "publishedAt": iso(item.published_at),
        "runAt": run_at,
    }


def newest_first(items):
    return sorted(items, key=lambda i: (i["runAt"], i["score"]), reverse=True)


async def cap_stories(client, items):
    news = [{"n": n, "title": i["title"], "summary": i["summary"]} for n, i in enumerate(items)]
    answer = parse_json_response(
        await client.complete(system=STORIES_PROMPT, user=json.dumps(news, ensure_ascii=False))
    )
    stories = answer.get("stories") if answer else None
    if not isinstance(stories, list) or not all(isinstance(s, list) for s in stories):
        raise ValueError("no list of stories in the AI response")
    grouped, dropped = set(), set()
    for story in stories:
        members = {n for n in story if type(n) is int and 0 <= n < len(items)} - grouped
        grouped |= members
        ranked = sorted(members, key=lambda n: (-items[n]["score"], n))
        names = [items[n]["source"]["name"] for n in ranked]
        second = next((n for n, name in zip(ranked, names) if name != names[0]), None)
        kept = {*ranked[:1], second}
        dropped |= members - kept
        kept_titles = " | ".join(items[n]["title"] for n in ranked if n in kept)
        for i in (items[n] for n in ranked if n not in kept):
            line = (
                f"cut from {i['topic']}: {i['score']} {i['source']['name']}: {i['title']}"
                f" (kept: {kept_titles})"
            )
            # GitHub Actions runs "::" commands at a line start and "##[" commands anywhere.
            print(" ".join(line.split()).replace("##[", "# ["))
    return [i for n, i in enumerate(items) if n not in dropped]


async def write_digest(client, items):
    news = [{"title": i["title"], "summary": i["summary"]} for i in items]
    # Horizon's clients force JSON mode, so the text arrives wrapped in an object.
    answer = parse_json_response(
        await client.complete(system=DIGEST_PROMPT, user=json.dumps(news, ensure_ascii=False))
    )
    text = answer.get("digest") if answer else None
    if not isinstance(text, str) or not text.strip():
        raise ValueError("no digest text in the AI response")
    return text.strip()


def spread(items, limit):
    routes = {}
    for item in sorted(items, key=lambda i: i.published_at, reverse=True):
        routes.setdefault(profile_route_key(item.profile), []).append(item)
    return [i for turn in zip_longest(*routes.values()) for i in turn if i][:limit]


def print_counts(report, merged, linked, unseen, new):
    print(f"fetched: {report.total_fetched}")
    print(f"after dedup: {len(merged)}")
    print(f"with their own link: {len(linked)}")
    print(f"after seen filter: {unseen}")
    print(f"to score: {len(new)}")
    print(f"content characters: {sum(min(len(i.content or ''), 1000) for i in new)}")
    profiles = (
        ",".join(i.profile) if isinstance(i.profile, list) else i.profile or "auto" for i in new
    )
    for title, counts in (
        ("per feed", Counter(source_name(i) for i in new)),
        ("per requested profile", Counter(profiles)),
    ):
        print(f"{title}:")
        for name, count in counts.most_common():
            print(f"  {count:5} {name}")


async def run(orchestrator, data, now, cadence, fetch_only=False, limit=None):
    slot = now.replace(hour=now.hour // cadence * cadence, minute=0, second=0, microsecond=0)
    run_at = iso(slot)
    cutoff = iso(now - RETENTION)

    seen_path = data / "state" / "seen.json"
    seen = {key: at for key, at in load(seen_path, {}).items() if at >= cutoff}
    topics = {}
    for profile in orchestrator.profiles.profiles:
        stored = load(data / "topics" / f"{profile.id}.json", {"items": [], "digests": []})
        topics[profile.id] = {
            "topic": profile.id,
            "items": [i for i in stored["items"] if i["runAt"] >= cutoff],
            "digests": [d for d in stored["digests"] if d["runAt"] >= cutoff],
        }

    window = timedelta(hours=orchestrator.config.collection.time_window_hours)
    report, merged = await orchestrator.collect_for_digest(now - window)
    if report.status == "failure":
        raise RuntimeError(report.failure_message())

    # A fallback URL is the feed's own address, so the Item could not link to its article.
    linked = [i for i in merged if not i.metadata.get(URL_IS_FALLBACK_KEY)]
    # A Run that died before writing seen.json may still have published Items.
    published = {i["id"] for topic in topics.values() for i in topic["items"]}
    new = {}
    for item in linked:
        key = url_hash(item)
        if key not in seen and item_id(key) not in published:
            # Horizon keeps one copy of a URL per requested profile; an Item has one Topic.
            new.setdefault(key, item)
    unseen = len(new)
    new = list(new.values())
    if limit:
        new = spread(new, limit)
        print(f"left out by --limit: {unseen - len(new)}")

    if fetch_only:
        print_counts(report, merged, linked, unseen, new)
        return

    changed = set()
    if new:
        analyzed = await orchestrator.analyze_items(new)
        scored = [i for i in analyzed if score_of(i) >= 0]
        seen.update((url_hash(i), iso(now)) for i in scored)
        # Horizon's topic dedup merges only near-identical Items; cap_stories replaces it.
        selected = await orchestrator.select_digest_items(scored, topic_dedup=False)
        entries = {}
        for item in selected.items:
            entry = export(item, run_at)
            entries.setdefault(entry["topic"], []).append(entry)
        for topic_id, items in entries.items():
            if len(items) >= 2:
                try:
                    items = await cap_stories(orchestrator.ai_client, items)
                except Exception as exc:
                    print(f"Stories failed for {topic_id}: {exc!r}", file=sys.stderr)
            topics[topic_id]["items"].extend(items)
            changed.add(topic_id)

    for topic_id, topic in topics.items():
        topic["items"] = newest_first(topic["items"])
        current = [i for i in topic["items"] if i["runAt"] == run_at]
        others = [d for d in topic["digests"] if d["runAt"] != run_at]
        has_digest = len(others) < len(topic["digests"])
        if len(current) >= 2 and (topic_id in changed or not has_digest):
            topic["digests"] = others
            try:
                text = await write_digest(orchestrator.ai_client, current)
                topic["digests"].append({"runAt": run_at, "text": text})
            except Exception as exc:
                print(f"Digest failed for {topic_id}: {exc!r}", file=sys.stderr)
        topic["digests"].sort(key=lambda d: d["runAt"], reverse=True)

    for topic_id, topic in topics.items():
        write(data / "topics" / f"{topic_id}.json", topic)
    day_ago = iso(now - timedelta(hours=24))
    recent = [i for topic in topics.values() for i in topic["items"] if i["runAt"] >= day_ago]
    write(data / "today.json", {"items": newest_first(recent)})
    write(seen_path, seen)
    write(data / "meta.json", {
        "cadenceHours": cadence,
        "lastRun": run_at,
        "nextRun": iso(slot + timedelta(hours=cadence)),
    })
    usage = get_usage_snapshot()
    print(f"AI tokens: {usage.total_input_tokens} in, {usage.total_output_tokens} out")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--fetch-only", action="store_true")
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be at least 1")
    cadence = int(os.environ.get("RUN_EVERY_HOURS") or 8)
    if cadence < 1 or 24 % cadence:
        parser.error(f"RUN_EVERY_HOURS must divide 24, got {cadence}")

    # Horizon's storage creates folders of its own; keep them out of the repo and the data.
    with tempfile.TemporaryDirectory() as scratch:
        storage = StorageManager(scratch, config_path=str(HERE / "config.json"))
        orchestrator = HorizonOrchestrator(storage.load_config(), storage, base_dir=HERE)
        now = datetime.now(timezone.utc)
        asyncio.run(run(orchestrator, args.data, now, cadence, args.fetch_only, args.limit))


if __name__ == "__main__":
    main()
