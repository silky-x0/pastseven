import asyncio
import json
from datetime import datetime, timedelta, timezone

import pytest
import run
from src.ai.errors import AIProviderUnavailableError
from src.ai.prompting.deduplication import TOPIC_DEDUP_SYSTEM
from src.models import Comment, Config, ContentItem
from src.orchestrator import HorizonOrchestrator
from src.scrapers.collector import FetchReport, SourceFetchOutcome
from src.storage.manager import StorageManager

NOW = datetime(2026, 1, 31, 9, 30, tzinfo=timezone.utc)
SLOT = "2026-01-31T08:00:00Z"
TOPICS = ("science", "sports")


class FakeAI:
    def __init__(self, scores):
        self.scores = scores
        self.scored = []
        self.prompts = []
        self.stories = []
        self.stories_reply = '{"stories": []}'
        self.digests = []
        self.digest_reply = None

    async def complete(self, system, user, temperature=None, max_tokens=None):
        self.prompts.append(system)
        if system == run.STORIES_PROMPT:
            self.stories.append(json.loads(user))
            if isinstance(self.stories_reply, Exception):
                raise self.stories_reply
            return self.stories_reply
        if system == run.DIGEST_PROMPT:
            self.digests.append(json.loads(user))
            if isinstance(self.digest_reply, Exception):
                raise self.digest_reply
            return self.digest_reply or json.dumps({"digest": f"Digest of {len(self.digests[-1])}"})
        title = user.split("Title: ")[1].split("\n")[0]
        self.scored.append(title)
        score = self.scores.get(title, 8)
        return json.dumps({"score": score, "reason": "SECRET reason", "summary": f"About {title}"})


def news(name, profile="science", **fields):
    values = {
        "id": f"rss:feed:{name}",
        "source_type": "rss",
        "title": name,
        "url": f"https://www.example.com/{name}",
        "content": "SECRET content",
        "comments": [Comment(text="SECRET comment")],
        "published_at": NOW,
        "profile": profile,
        "metadata": {"feed_name": "Example"},
    }
    return ContentItem(**values | fields)


@pytest.fixture
def pipeline(tmp_path):
    for topic in TOPICS:
        folder = tmp_path / "profiles" / topic
        folder.mkdir(parents=True)
        (folder / "prompt.md").write_text("Rate it.")
        (folder / "profile.json").write_text(json.dumps({
            "id": topic, "name": topic, "match": "prompt.md", "analysis": "prompt.md",
            "enrichment": {"prompt": "prompt.md", "blocks": [{"id": "summary"}]},
        }))
    config = Config.model_validate({
        "ai": {"provider": "openai", "model": "fake", "api_key_env": "UNUSED"},
        "sources": {},
        "processing": {
            "default_profile": "science",
            "profile_settings": {topic: {"threshold": 7.0} for topic in TOPICS},
        },
    })

    class Pipeline:
        ai = FakeAI({})
        data = tmp_path / "data"

        def run(self, *items, now=NOW, status="success", **options):
            storage = StorageManager(str(tmp_path / "scratch"))
            orchestrator = HorizonOrchestrator(config, storage, base_dir=tmp_path)
            orchestrator.ai_client = self.ai

            async def fetch(since):
                return FetchReport([SourceFetchOutcome("RSS Feeds", status, list(items))])

            orchestrator.collector.fetch = fetch
            asyncio.run(run.run(orchestrator, self.data, now, 8, **options))

        def read(self, name):
            return json.loads((self.data / name).read_text())

        def titles(self, name="topics/science.json"):
            return [i["title"] for i in self.read(name)["items"]]

        def files(self):
            return {p: p.read_bytes() for p in self.data.rglob("*") if p.is_file()}

    return Pipeline()


def test_only_allowed_fields_are_published(pipeline):
    pipeline.run(news("a"), news("b"))
    item = pipeline.read("topics/science.json")["items"][0]
    assert item == {
        "id": item["id"], "topic": "science", "title": "a", "summary": "About a", "score": 8,
        "source": {"name": "Example", "domain": "example.com"},
        "url": "https://www.example.com/a", "publishedAt": "2026-01-31T09:30:00Z", "runAt": SLOT,
    }
    assert item["id"].isalnum()
    assert not any(b"SECRET" in content for content in pipeline.files().values())
    assert pipeline.ai.digests == [
        [{"title": "a", "summary": "About a"}, {"title": "b", "summary": "About b"}]
    ]


def test_threshold_is_inclusive_and_highest_score_comes_first(pipeline):
    pipeline.ai.scores = {"low": 6.9, "exact": 7.0, "high": 9}
    pipeline.run(news("low"), news("exact"), news("high"))
    assert pipeline.titles() == ["high", "exact"]


def test_seen_items_are_not_scored_twice(pipeline):
    pipeline.ai.scores = {"low": 2}
    pipeline.run(news("low"), news("a"))
    later = NOW + timedelta(hours=8)
    pipeline.run(
        news("low"), news("a", url="https://www.example.com/a?utm_source=x"), now=later
    )
    assert sorted(pipeline.ai.scored) == ["a", "low"]
    assert pipeline.titles() == ["a"]
    assert pipeline.read("meta.json") == {
        "cadenceHours": 8, "lastRun": "2026-01-31T16:00:00Z", "nextRun": "2026-02-01T00:00:00Z",
    }


def test_published_items_are_not_repeated_when_seen_was_not_written(pipeline):
    pipeline.run(news("a"))
    (pipeline.data / "state" / "seen.json").unlink()
    pipeline.run(news("a"), now=NOW + timedelta(hours=8))
    assert pipeline.ai.scored == ["a"]


def test_failed_scoring_is_retried(pipeline):
    pipeline.ai.scores = {"bad": "not a number"}
    pipeline.run(news("bad"), news("a"))
    assert pipeline.titles() == ["a"]
    pipeline.ai.scores = {}
    pipeline.run(news("bad"), news("a"), now=NOW + timedelta(hours=8))
    assert pipeline.titles() == ["bad", "a"]


def test_item_without_its_own_link_is_dropped(pipeline):
    pipeline.run(news("a", metadata={"feed_name": "Example", "url_is_fallback": True}))
    assert pipeline.ai.scored == [] and pipeline.titles() == []


def test_same_url_gets_one_topic(pipeline):
    pipeline.run(news("a"), news("a", profile="sports"))
    assert pipeline.titles("today.json") == ["a"]


def from_sources(*names):
    return [news(t, metadata={"feed_name": name}) for t, name in zip("abcdef", names)]


@pytest.mark.parametrize(("scores", "names", "stories", "kept"), [
    ([9, 8.5, 8, 7.5, 7], "XXYZX", [[3, 1, 0, 2]], "ace"),
    ([8, 8, 8, 8], "XYZX", [[3, 2, 1, 0]], "ab"),
    ([9, 8, 7], "XXX", [[0, 1]], "ac"),
    ([9, 8, 7], "XYZ", [], "abc"),
    ([9, 8, 8, 7], "XXYY", [[0, 1], [2, 3]], "ac"),
    ([9, 8, 7], "XXX", [[0, 1], [1, 2]], "ac"),
    ([9, 8, 7], "XXX", [[0, True, "1", 1.0, None, [1], -1, 3], []], "abc"),
])
def test_story_keeps_its_two_best_items_from_different_sources(
    pipeline, scores, names, stories, kept
):
    pipeline.ai.scores = dict(zip("abcdef", scores))
    pipeline.ai.stories_reply = json.dumps({"stories": stories})
    pipeline.run(*from_sources(*names))
    assert pipeline.titles() == list(kept)
    assert [i["title"] for digest in pipeline.ai.digests for i in digest] == list(kept)


def test_items_dropped_from_a_story_do_not_come_back(pipeline):
    pipeline.ai.stories_reply = '{"stories": [[0, 1]]}'
    pipeline.run(*from_sources("X", "X"))
    pipeline.run(*from_sources("X", "X"), now=NOW + timedelta(hours=8))
    assert sorted(pipeline.ai.scored) == ["a", "b"] and pipeline.titles() == ["a"]


def test_items_cut_from_a_story_are_printed_on_one_line(pipeline, capsys):
    pipeline.ai.scores = {"a": 9, "b": 8, "c": 7.5, "d": 7}
    pipeline.ai.stories_reply = '{"stories": [[0, 1, 2]]}'
    a, b, c, d = from_sources("X", "Y", "Z\n::error::z", "X")
    c.title = "c\n::error::x\r\n##[error]y"
    pipeline.run(a, b, c, d)
    lines = capsys.readouterr().out.splitlines()
    assert [line for line in lines if "error" in line] == [
        "cut from science: 7.5 Z ::error::z: c ::error::x # [error]y (kept: a | b)"
    ]
    assert pipeline.titles() == ["a", "b", "d"]


def test_stories_replace_the_dedup_call_of_horizon(pipeline):
    pipeline.run(news("a"), news("b"), news("c", profile="sports"))
    assert pipeline.ai.stories == [
        [{"n": 0, "title": "a", "summary": "About a"}, {"n": 1, "title": "b", "summary": "About b"}]
    ]
    assert TOPIC_DEDUP_SYSTEM not in pipeline.ai.prompts


@pytest.mark.parametrize("reply", [
    RuntimeError("down"), AIProviderUnavailableError("signed out"), "Plain text", "[[0, 1]]",
    '{"groups": [[0, 1]]}', '{"stories": null}', '{"stories": {"0": [0, 1]}}',
    '{"stories": [0, 1]}', '{"stories": [[0, 1], 2]}',
])
def test_stories_failure_publishes_everything(pipeline, capsys, reply):
    pipeline.ai.stories_reply = reply
    pipeline.run(news("a"), news("b"), news("c"))
    assert pipeline.titles() == ["a", "b", "c"]
    assert "Stories failed for science" in capsys.readouterr().err


def test_digest_needs_two_items(pipeline):
    pipeline.run(news("a"), news("b"), news("c", profile="sports"))
    assert pipeline.read("topics/science.json")["digests"] == [
        {"runAt": SLOT, "text": "Digest of 2"}
    ]
    assert pipeline.read("topics/sports.json")["digests"] == []


def test_same_slot_rerun_merges_items_and_replaces_digest(pipeline):
    pipeline.run(news("a"), news("b"))
    pipeline.run(news("b"), news("c"), now=NOW + timedelta(hours=1))
    assert sorted(pipeline.titles()) == ["a", "b", "c"]
    assert pipeline.read("topics/science.json")["digests"] == [
        {"runAt": SLOT, "text": "Digest of 3"}
    ]


def test_old_data_is_pruned_when_nothing_is_new(pipeline):
    pipeline.run(news("a"), news("b"))
    pipeline.run(now=NOW + timedelta(days=2))
    assert len(pipeline.titles()) == 2 and pipeline.titles("today.json") == []
    pipeline.run(now=NOW + timedelta(days=31))
    assert pipeline.read("topics/science.json") == {"topic": "science", "items": [], "digests": []}
    assert pipeline.read("state/seen.json") == {}
    assert pipeline.read("meta.json")["lastRun"] == "2026-03-03T08:00:00Z"


@pytest.mark.parametrize("reply", [
    RuntimeError("down"), "Plain text", "[]", '{"text": "x"}', '{"digest": " "}', '{"digest": ["x"]}',
])
def test_digest_failure_still_publishes_items(pipeline, reply):
    pipeline.ai.digest_reply = reply
    pipeline.run(news("a"), news("b"))
    assert len(pipeline.titles()) == 2
    assert pipeline.read("topics/science.json")["digests"] == []


@pytest.mark.parametrize("name", ["topics/science.json", "state/seen.json"])
def test_corrupt_file_stops_the_run(pipeline, name):
    pipeline.run(news("a"))
    (pipeline.data / name).write_text('{"items": [')
    before = pipeline.files()
    with pytest.raises(ValueError, match="Corrupt file"):
        pipeline.run(news("b"), now=NOW + timedelta(hours=8))
    assert pipeline.files() == before


def test_failed_collection_and_fetch_only_write_nothing(pipeline):
    with pytest.raises(RuntimeError):
        pipeline.run(status="failure")
    pipeline.run(news("a"), fetch_only=True)
    assert not pipeline.data.exists() and pipeline.ai.scored == []


def test_limit_spreads_over_profiles_and_leaves_the_rest_for_later(pipeline, capsys):
    items = [
        news("old", published_at=NOW - timedelta(hours=2)),
        news("mid", published_at=NOW - timedelta(hours=1)),
        news("new"),
        news("match", profile="sports", published_at=NOW - timedelta(hours=3)),
    ]
    pipeline.run(*items, limit=3)
    assert sorted(pipeline.ai.scored) == ["match", "mid", "new"]
    assert "left out by --limit: 1" in capsys.readouterr().out
    pipeline.run(*items)
    assert pipeline.ai.scored[3:] == ["old"]


@pytest.mark.parametrize(("hour", "slot", "following"), [
    (0, "2026-01-31T00:00:00Z", "2026-01-31T08:00:00Z"),
    (7, "2026-01-31T00:00:00Z", "2026-01-31T08:00:00Z"),
    (23, "2026-01-31T16:00:00Z", "2026-02-01T00:00:00Z"),
])
def test_slot_flooring(pipeline, hour, slot, following):
    pipeline.run(now=NOW.replace(hour=hour))
    meta = pipeline.read("meta.json")
    assert (meta["lastRun"], meta["nextRun"]) == (slot, following)


def test_cadence_must_divide_a_day(monkeypatch):
    monkeypatch.setenv("RUN_EVERY_HOURS", "7")
    monkeypatch.setattr("sys.argv", ["run.py", "--data", "unused"])
    with pytest.raises(SystemExit) as stopped:
        run.main()
    assert stopped.value.code == 2
