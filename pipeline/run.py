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

from src.ai.errors import AIProviderUnavailableError
from src.ai.tokens import get_usage_snapshot
from src.ai.utils import gather_ai_tasks, parse_json_response
from src.orchestrator import HorizonOrchestrator
from src.processing.deduplication import deduplication_url_key
from src.scrapers.base import URL_IS_FALLBACK_KEY
from src.storage.manager import StorageManager
from tenacity import (
    retry,
    retry_if_exception_type,
    retry_if_not_exception_type,
    stop_after_attempt,
    wait_exponential,
)

HERE = Path(__file__).resolve().parent
DIGEST_PROMPT = (HERE / "digest.md").read_text(encoding="utf-8")
STORIES_PROMPT = (HERE / "stories.md").read_text(encoding="utf-8")
NEWS_PROMPT = (HERE / "scoring.md").read_text(encoding="utf-8")
PAPERS_PROMPT = (HERE / "research.md").read_text(encoding="utf-8")
NEWS_TOPICS = (
    "technology", "science", "business-finance", "politics-policy", "world-geopolitics",
    "legal-civic", "health", "environment", "sports", "culture-lifestyle",
)
PAPERS_TOPIC = "research"
# Feeds with this category in config.json carry research papers.
PAPERS_CATEGORY = "preprints"
GROUP_SIZE = 10
NEWS_CHARACTERS = 400
PAPER_CHARACTERS = 700
PUBLISH_SCORE = 4.0
HIGH_SCORE = 7.0
RETENTION = timedelta(days=30)
LOW_RETENTION = timedelta(days=7)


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


def is_paper(item):
    return item.metadata.get("category") == PAPERS_CATEGORY


def prompt_text(item):
    return (item.content or "")[:PAPER_CHARACTERS if is_paper(item) else NEWS_CHARACTERS]


def export(item, rating, run_at):
    url = str(item.url)
    return {
        "id": item_id(url_hash(item)),
        "topic": rating["topic"],
        "title": item.title,
        "summary": rating["summary"],
        "score": rating["score"],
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


# The same retries Horizon gives its own scoring calls.
retry_ai = retry(
    retry=retry_if_exception_type(Exception)
    & retry_if_not_exception_type(AIProviderUnavailableError),
    stop=stop_after_attempt(3),
    wait=wait_exponential(min=2, max=10),
    reraise=True,
)


@retry_ai
async def score_group(client, items):
    papers = is_paper(items[0])
    group = [
        {"n": n}
        | ({} if papers else {"source": source_name(i)})
        | {"title": i.title, "text": prompt_text(i)}
        for n, i in enumerate(items)
    ]
    answer = parse_json_response(
        await client.complete(
            system=PAPERS_PROMPT if papers else NEWS_PROMPT,
            user=json.dumps(group, ensure_ascii=False),
        )
    )
    entries = answer.get("items") if answer else None
    if not isinstance(entries, list):
        raise ValueError("no list of items in the AI response")
    ratings = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        n, score, summary = entry.get("n"), entry.get("score"), entry.get("summary")
        topic = PAPERS_TOPIC if papers else entry.get("topic")
        # JSON can carry lone surrogates, which cannot be written as UTF-8.
        text = isinstance(summary, str) and summary.encode(errors="ignore").decode().strip()
        if (
            type(n) is int and 0 <= n < len(items) and n not in ratings
            and type(score) in (int, float) and 0 <= score <= 10
            and text
            and (papers or topic in NEWS_TOPICS)
        ):
            ratings[n] = {"topic": topic, "score": score, "summary": text}
    if not ratings:
        raise ValueError("no valid entry in the AI response")
    return ratings


async def score_items(client, items, concurrency):
    semaphore = asyncio.Semaphore(concurrency)
    ratings = {}

    async def score(group):
        async with semaphore:
            try:
                scored = await score_group(client, group)
            except AIProviderUnavailableError:
                raise
            except Exception as exc:
                print(f"Scoring failed for {len(group)} Items: {exc!r}", file=sys.stderr)
                return
        ratings.update((url_hash(group[n]), rating) for n, rating in scored.items())

    # The AI scores Items against the rest of their group, so mix the feeds.
    mixed = spread(items)
    news = [i for i in mixed if not is_paper(i)]
    papers = [i for i in mixed if is_paper(i)]
    await gather_ai_tasks(
        score(kind[start:start + GROUP_SIZE])
        for kind in (news, papers)
        for start in range(0, len(kind), GROUP_SIZE)
    )
    return ratings


@retry_ai
async def cap_stories(client, items):
    news = [{"n": n, "topic": i["topic"], "title": i["title"]} for n, i in enumerate(items)]
    answer = parse_json_response(
        await client.complete(system=STORIES_PROMPT, user=json.dumps(news, ensure_ascii=False))
    )
    stories = answer.get("stories") if answer else None
    if not isinstance(stories, list):
        raise ValueError("no list of stories in the AI response")
    grouped, dropped = set(), set()
    for story in stories:
        if not isinstance(story, dict):
            continue
        event, numbers = story.get("event"), story.get("items")
        event = isinstance(event, str) and event.encode(errors="ignore").decode().strip()
        if not event or not isinstance(numbers, list):
            continue
        members = {n for n in numbers if type(n) is int and 0 <= n < len(items)} - grouped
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
                f" (kept: {kept_titles}) (event: {event})"
            )
            # GitHub Actions runs "::" commands at a line start and "##[" commands anywhere.
            print(" ".join(line.split()).replace("##[", "# ["))
    return [i for n, i in enumerate(items) if n not in dropped]


@retry_ai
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


def spread(items, limit=None):
    feeds = {}
    for item in sorted(items, key=lambda i: i.published_at, reverse=True):
        feeds.setdefault(source_name(item), []).append(item)
    return [i for turn in zip_longest(*feeds.values()) for i in turn if i][:limit]


def print_counts(report, merged, linked, unseen, new):
    print(f"fetched: {report.total_fetched}")
    print(f"after dedup: {len(merged)}")
    print(f"with their own link: {len(linked)}")
    print(f"after seen filter: {unseen}")
    print(f"to score: {len(new)}")
    print(f"papers: {sum(is_paper(i) for i in new)}")
    print(f"content characters: {sum(len(prompt_text(i)) for i in new)}")
    print("per feed:")
    for name, count in Counter(source_name(i) for i in new).most_common():
        print(f"  {count:5} {name}")


async def run(orchestrator, data, now, cadence, fetch_only=False, limit=None):
    slot = now.replace(hour=now.hour // cadence * cadence, minute=0, second=0, microsecond=0)
    run_at = iso(slot)
    cutoff = iso(now - RETENTION)
    low_cutoff = iso(now - LOW_RETENTION)

    seen_path = data / "state" / "seen.json"
    seen = {key: at for key, at in load(seen_path, {}).items() if at >= cutoff}
    topics = {}
    for topic_id in (*NEWS_TOPICS, PAPERS_TOPIC):
        stored = load(data / "topics" / f"{topic_id}.json", {"items": [], "digests": []})
        topics[topic_id] = {
            "topic": topic_id,
            "items": [
                i for i in stored["items"]
                if i["runAt"] >= (cutoff if i["score"] >= HIGH_SCORE else low_cutoff)
            ],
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
    new = []
    for item in linked:
        key = url_hash(item)
        if item_id(key) in published:
            seen.setdefault(key, iso(now))
        elif key not in seen:
            new.append(item)
    unseen = len(new)
    if limit:
        new = spread(new, limit)
        print(f"left out by --limit: {unseen - len(new)}")

    if fetch_only:
        print_counts(report, merged, linked, unseen, new)
        return

    changed = set()
    if new:
        ratings = await score_items(
            orchestrator.ai_client, new, orchestrator.config.ai.analysis_concurrency
        )
        print(f"not scored, left for the next Run: {len(new) - len(ratings)}")
        if not ratings:
            raise RuntimeError(f"AI scoring failed for all {len(new)} Items")
        seen.update((key, iso(now)) for key in ratings)
        items = []
        for item in spread(new):
            rating = ratings.get(url_hash(item))
            if rating and rating["score"] >= PUBLISH_SCORE:
                items.append(export(item, rating, run_at))
        if len(items) >= 2:
            try:
                items = await cap_stories(orchestrator.ai_client, items)
            except Exception as exc:
                print(f"Stories failed: {exc!r}", file=sys.stderr)
        for item in items:
            topics[item["topic"]]["items"].append(item)
            if item["score"] >= HIGH_SCORE:
                changed.add(item["topic"])

    for topic_id, topic in topics.items():
        topic["items"] = newest_first(topic["items"])
        current = [
            i for i in topic["items"] if i["runAt"] == run_at and i["score"] >= HIGH_SCORE
        ]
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
