import asyncio
import json
from datetime import datetime, timedelta, timezone

import pytest
import run
from src.ai.errors import AIProviderUnavailableError
from src.models import Comment, Config, ContentItem
from src.orchestrator import HorizonOrchestrator
from src.scrapers.collector import FetchReport, SourceFetchOutcome
from src.storage.manager import StorageManager
from tenacity import wait_none

NOW = datetime(2026, 1, 31, 9, 30, tzinfo=timezone.utc)
SLOT = "2026-01-31T08:00:00Z"
PROMPTS = (run.NEWS_PROMPT, run.PAPERS_PROMPT, run.STORIES_PROMPT, run.DIGEST_PROMPT)


def answer(reply):
    if isinstance(reply, list):
        reply = reply.pop(0)
    if isinstance(reply, Exception):
        raise reply
    return reply


class FakeAI:
    def __init__(self):
        self.scores = {}
        self.topics = {}
        self.entries = {}
        self.broken = set()
        self.groups = []
        self.prompts = []
        self.stories = []
        self.stories_reply = '{"stories": []}'
        self.digests = []
        self.digest_reply = None

    async def complete(self, system, user, temperature=None, max_tokens=None):
        self.prompts.append(system)
        if system == run.STORIES_PROMPT:
            self.stories.append(json.loads(user))
            return answer(self.stories_reply)
        if system == run.DIGEST_PROMPT:
            self.digests.append(json.loads(user))
            return answer(self.digest_reply) or json.dumps({"digest": f"Digest of {len(self.digests[-1])}"})
        group = json.loads(user)
        self.groups.append(group)
        titles = [i["title"] for i in group]
        if self.broken & set(titles):
            raise RuntimeError("down")
        entries = [
            {
                "n": n, "why": "SECRET reason", "topic": self.topics.get(title, "science"),
                "score": self.scores.get(title, 8), "summary": f"About {title}",
            } | self.entries.get(title, {})
            for n, title in enumerate(titles)
        ]
        return json.dumps({"items": entries})

    @property
    def scored(self):
        return [i["title"] for group in self.groups for i in group]


def news(name, **fields):
    values = {
        "id": f"rss:feed:{name}",
        "source_type": "rss",
        "title": name,
        "url": f"https://www.example.com/{name}",
        "content": "SECRET content " * 100,
        "comments": [Comment(text="SECRET comment")],
        "published_at": NOW,
        "metadata": {"feed_name": "Example"},
    }
    return ContentItem(**values | fields)


def paper(name, **fields):
    return news(name, metadata={"feed_name": "arXiv", "category": "preprints"}, **fields)


@pytest.fixture
def pipeline(tmp_path, monkeypatch):
    for call in (run.score_group, run.cap_stories, run.write_digest):
        monkeypatch.setattr(call.retry, "wait", wait_none())
    config = Config.model_validate({
        "ai": {"provider": "openai", "model": "fake", "api_key_env": "UNUSED"}, "sources": {},
    })

    class Pipeline:
        ai = FakeAI()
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


def test_publish_score_is_inclusive_and_highest_score_comes_first(pipeline):
    pipeline.ai.scores = {"low": 3.9, "exact": 4.0, "high": 9}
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
    assert len(pipeline.read("state/seen.json")) == 1


def test_groups_hold_ten_items_and_keep_papers_apart(pipeline):
    pipeline.run(*(news(f"n{n}") for n in range(11)), *(paper(f"p{n}") for n in range(11)))
    assert sorted((len(g), g[0]["title"][0]) for g in pipeline.ai.groups) == [
        (1, "n"), (1, "p"), (10, "n"), (10, "p"),
    ]
    assert pipeline.ai.prompts.count(run.NEWS_PROMPT) == 2
    assert pipeline.ai.prompts.count(run.PAPERS_PROMPT) == 2
    text = "SECRET content " * 100
    first = {g[0]["title"]: g[0] for g in pipeline.ai.groups}
    assert first["n0"] == {"n": 0, "source": "Example", "title": "n0", "text": text[:400]}
    assert first["p0"] == {"n": 0, "title": "p0", "text": text[:700]}


def test_groups_mix_feeds(pipeline):
    pipeline.run(*from_sources("X", "X", "Y", "Y"))
    assert pipeline.ai.scored == ["a", "c", "b", "d"]


def test_topic_comes_from_the_ai_and_papers_go_to_research(pipeline):
    pipeline.ai.topics = {"a": "sports", "p": "sports"}
    pipeline.run(news("a"), paper("p"))
    assert pipeline.titles("topics/sports.json") == ["a"]
    assert pipeline.titles("topics/research.json") == ["p"]
    assert pipeline.titles("topics/science.json") == []


def test_every_topic_is_written_without_items(pipeline):
    pipeline.run()
    ids = {p.stem for p in (pipeline.data / "topics").iterdir()}
    assert ids == {*run.NEWS_TOPICS, "research"} and len(ids) == 11
    assert pipeline.read("topics/research.json") == {
        "topic": "research", "items": [], "digests": [],
    }


@pytest.mark.parametrize("bad", [
    {"n": -1}, {"n": 2}, {"n": 0}, {"n": True}, {"n": 1.0}, {"n": "1"}, {"n": None},
    {"score": True}, {"score": float("nan")}, {"score": float("inf")}, {"score": -0.1},
    {"score": 10.1}, {"score": "8"}, {"score": None},
    {"topic": "cooking"}, {"topic": "research"}, {"topic": None}, {"topic": ["science"]},
    {"summary": ""}, {"summary": " \n"}, {"summary": None}, {"summary": ["x"]},
    {"summary": "\ud800"},
])
def test_invalid_entries_are_dropped_and_retried(pipeline, capsys, bad):
    pipeline.ai.entries = {"bad": bad}
    pipeline.run(news("a"), news("bad"))
    items = pipeline.read("topics/science.json")["items"]
    assert [(i["title"], i["summary"]) for i in items] == [("a", "About a")]
    assert pipeline.read("topics/research.json")["items"] == []
    assert len(pipeline.read("state/seen.json")) == 1
    assert "not scored, left for the next Run: 1" in capsys.readouterr().out
    pipeline.ai.entries = {}
    pipeline.run(news("a"), news("bad"), now=NOW + timedelta(hours=8))
    assert pipeline.titles() == ["bad", "a"]
    assert pipeline.ai.scored == ["a", "bad", "bad"]


@pytest.mark.parametrize("score", [0, 10])
def test_score_limits_are_valid(pipeline, score):
    pipeline.ai.scores = {"a": score}
    pipeline.run(news("a"))
    assert len(pipeline.read("state/seen.json")) == 1


def test_failed_group_is_retried_and_does_not_lose_the_others(pipeline, capsys):
    items = [news(f"n{n:02}", published_at=NOW - timedelta(minutes=n)) for n in range(12)]
    pipeline.ai.broken = {"n11"}
    pipeline.run(*items)
    assert sorted(pipeline.titles()) == [f"n{n:02}" for n in range(10)]
    assert pipeline.ai.scored.count("n11") == 3
    printed = capsys.readouterr()
    assert "not scored, left for the next Run: 2" in printed.out
    assert "Scoring failed for 2 Items" in printed.err
    pipeline.ai.broken = set()
    pipeline.run(*items, now=NOW + timedelta(hours=8))
    assert len(pipeline.titles()) == 12


@pytest.mark.parametrize("reply", [
    "Plain text", "[]", '{"scores": []}', '{"items": {}}', '{"items": []}', '{"items": [1]}',
    RuntimeError("down"), AIProviderUnavailableError("signed out"),
])
def test_all_groups_failing_writes_nothing(pipeline, reply):
    pipeline.run(news("a"))
    before = pipeline.files()

    async def complete(**_):
        if isinstance(reply, Exception):
            raise reply
        return reply

    pipeline.ai.complete = complete
    with pytest.raises(RuntimeError):
        pipeline.run(news("b"), paper("p"), now=NOW + timedelta(hours=8))
    assert pipeline.files() == before


def test_unavailable_provider_stops_the_run(pipeline):
    pipeline.run()
    before = pipeline.files()
    complete = pipeline.ai.complete

    async def news_only(system, user):
        if system == run.PAPERS_PROMPT:
            raise AIProviderUnavailableError("signed out")
        return await complete(system, user)

    pipeline.ai.complete = news_only
    with pytest.raises(AIProviderUnavailableError):
        pipeline.run(news("a"), paper("p"))
    assert pipeline.files() == before


def test_scoring_respects_the_concurrency_setting():
    active = peak = 0

    class SlowAI(FakeAI):
        async def complete(self, **request):
            nonlocal active, peak
            active += 1
            peak = max(peak, active)
            await asyncio.sleep(0)
            active -= 1
            return await super().complete(**request)

    items = [news(f"n{n}") for n in range(50)]
    assert len(asyncio.run(run.score_items(SlowAI(), items, 2))) == 50
    assert peak == 2


def test_item_without_its_own_link_is_dropped(pipeline):
    pipeline.run(news("a", metadata={"feed_name": "Example", "url_is_fallback": True}))
    assert pipeline.ai.scored == [] and pipeline.titles() == []


def test_same_url_gets_one_topic(pipeline):
    pipeline.run(news("a"), news("a", metadata={"feed_name": "Other"}))
    assert pipeline.titles("today.json") == ["a"]


def from_sources(*names):
    return [news(t, metadata={"feed_name": name}) for t, name in zip("abcdef", names)]


def grouped(*stories):
    return json.dumps({"stories": [{"event": "Event", "items": items} for items in stories]})


@pytest.mark.parametrize(("scores", "names", "stories", "kept"), [
    ([9, 8.5, 8, 7.5, 7], "XXYZX", [[3, 1, 0, 2]], "ace"),
    ([8, 8, 8, 8], "XYZX", [[3, 2, 1, 0]], "ab"),
    ([9, 8, 7], "XXX", [[0, 1]], "ac"),
    ([9, 8, 7], "XYZ", [], "abc"),
    ([9, 8, 8, 7], "XXYY", [[0, 2], [1, 3]], "ac"),
    ([9, 8, 7], "XXX", [[0, 1], [1, 2]], "ac"),
    ([9, 5, 4], "XYZ", [[0, 1, 2]], "ab"),
    ([9, 8, 7], "XXX", [[0, True, "1", 1.0, None, [1], -1, 3], []], "abc"),
])
def test_story_keeps_its_two_best_items_from_different_sources(
    pipeline, scores, names, stories, kept
):
    pipeline.ai.scores = dict(zip("abcdef", scores))
    pipeline.ai.stories_reply = grouped(*stories)
    pipeline.run(*from_sources(*names))
    assert pipeline.titles() == list(kept)
    high = [title for title in kept if pipeline.ai.scores[title] >= 7]
    digest = [i["title"] for digest in pipeline.ai.digests for i in digest]
    assert digest == (high if len(high) >= 2 else [])


def test_items_dropped_from_a_story_do_not_come_back(pipeline):
    pipeline.ai.stories_reply = grouped([0, 1])
    pipeline.run(*from_sources("X", "X"))
    pipeline.run(*from_sources("X", "X"), now=NOW + timedelta(hours=8))
    assert sorted(pipeline.ai.scored) == ["a", "b"] and pipeline.titles() == ["a"]


def test_items_cut_from_a_story_are_printed_on_one_line(pipeline, capsys):
    pipeline.ai.stories_reply = grouped([0, 1, 2])
    a, b, c, d = from_sources("X", "Y", "Z\n::error::z", "X")
    c.title = "c\n::error::x\r\n##[error]y"
    pipeline.ai.scores = {"a": 9, "b": 8, c.title: 7.5, "d": 7}
    pipeline.run(a, b, c, d)
    lines = capsys.readouterr().out.splitlines()
    assert [line for line in lines if "error" in line] == [
        "cut from science: 7.5 Z ::error::z: c ::error::x # [error]y (kept: a | b) (event: Event)"
    ]
    assert pipeline.titles() == ["a", "b", "d"]


def test_event_name_cannot_inject_a_github_command(pipeline, capsys):
    event = "e\n::error::x\r\n##\ud800[error]y"
    pipeline.ai.stories_reply = json.dumps({"stories": [{"event": event, "items": [0, 1]}]})
    pipeline.run(*from_sources("X", "X"))
    lines = capsys.readouterr().out.splitlines()
    assert [line for line in lines if "error" in line] == [
        "cut from science: 8 X: b (kept: a) (event: e ::error::x # [error]y)"
    ]


def test_story_counts_across_topics(pipeline, capsys):
    pipeline.ai.scores = {"a": 9, "b": 8, "c": 7}
    pipeline.ai.topics = {"a": "sports", "c": "health"}
    pipeline.ai.stories_reply = grouped([0, 1, 2])
    pipeline.run(*from_sources("X", "Y", "Z"))
    assert pipeline.titles("today.json") == ["a", "b"]
    assert pipeline.titles("topics/sports.json") == ["a"] and pipeline.titles() == ["b"]
    assert pipeline.titles("topics/health.json") == []
    assert "cut from health: 7 Z: c (kept: a | b)" in capsys.readouterr().out


@pytest.mark.parametrize("bad", [
    1, None, "x", [0, 2], {}, {"items": [0, 2]}, {"event": None, "items": [0, 2]},
    {"event": " ", "items": [0, 2]}, {"event": "\ud800", "items": [0, 2]}, {"event": "Event"},
    {"event": "Event", "items": None}, {"event": "Event", "items": {"0": 2}},
])
def test_malformed_story_does_not_lose_the_others(pipeline, capsys, bad):
    good = {"event": "Event", "items": [0, 1]}
    pipeline.ai.stories_reply = json.dumps({"stories": [bad, good]})
    pipeline.run(*from_sources("X", "X", "X"))
    assert pipeline.titles() == ["a", "c"]
    assert "Stories failed" not in capsys.readouterr().err


def test_one_story_call_gets_only_topic_and_title_of_all_topics_mixed(pipeline):
    pipeline.ai.topics = {"c": "sports"}
    pipeline.ai.scores = {"low": 3.9}
    pipeline.run(news("a"), news("b"), news("c"), news("low"), paper("p"))
    assert pipeline.ai.stories == [[
        {"n": 0, "topic": "science", "title": "a"}, {"n": 1, "topic": "research", "title": "p"},
        {"n": 2, "topic": "science", "title": "b"}, {"n": 3, "topic": "sports", "title": "c"},
    ]]


def test_only_our_own_prompts_are_sent(pipeline):
    pipeline.run(news("a"), news("b"), paper("p"))
    assert set(pipeline.ai.prompts) == set(PROMPTS)


@pytest.mark.parametrize("reply", [
    RuntimeError("down"), AIProviderUnavailableError("signed out"), "Plain text", "[[0, 1]]",
    '{"groups": [[0, 1]]}', '{"stories": null}', '{"stories": {"event": "Event", "items": [0, 1]}}',
])
def test_stories_failure_publishes_everything(pipeline, capsys, reply):
    pipeline.ai.stories_reply = reply
    pipeline.ai.topics = {"c": "sports"}
    pipeline.run(news("a"), news("b"), news("c"))
    assert pipeline.titles("today.json") == ["a", "b", "c"]
    assert capsys.readouterr().err.count("Stories failed") == 1
    assert len(pipeline.ai.stories) == (1 if isinstance(reply, AIProviderUnavailableError) else 3)


def test_broken_answers_are_retried(pipeline, capsys):
    pipeline.ai.stories_reply = ["Plain text", RuntimeError("down"), grouped([0, 1])]
    pipeline.ai.digest_reply = ["Plain text", RuntimeError("down"), '{"digest": "Good"}']
    pipeline.run(*from_sources("X", "X", "X"))
    assert pipeline.titles() == ["a", "c"]
    assert pipeline.read("topics/science.json")["digests"] == [{"runAt": SLOT, "text": "Good"}]
    printed = capsys.readouterr()
    assert "failed" not in printed.err and printed.out.count("cut from") == 1


def test_digest_needs_two_items(pipeline):
    pipeline.ai.topics = {"c": "sports"}
    pipeline.run(news("a"), news("b"), news("c"))
    assert pipeline.read("topics/science.json")["digests"] == [
        {"runAt": SLOT, "text": "Digest of 2"}
    ]
    assert pipeline.read("topics/sports.json")["digests"] == []


def test_digest_covers_only_high_scores(pipeline):
    pipeline.ai.scores = {"a": 7.0, "b": 9, "c": 6.9, "d": 7, "e": 6.9}
    pipeline.ai.topics = {"d": "sports", "e": "sports"}
    pipeline.run(*(news(name) for name in "abcde"))
    assert [[i["title"] for i in digest] for digest in pipeline.ai.digests] == [["b", "a"]]
    assert pipeline.titles("topics/sports.json") == ["d", "e"]
    assert pipeline.read("topics/sports.json")["digests"] == []


def test_same_slot_rerun_with_only_low_items_keeps_the_digest(pipeline):
    pipeline.run(news("a"), news("b"))
    pipeline.ai.scores = {"c": 5}
    pipeline.run(news("c"), now=NOW + timedelta(hours=1))
    assert pipeline.titles() == ["a", "b", "c"] and len(pipeline.ai.digests) == 1
    assert len(pipeline.read("topics/science.json")["digests"]) == 1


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


def test_low_items_stay_seven_days_and_are_not_scored_again(pipeline):
    pipeline.ai.scores = {"low": 6.9, "high": 7.0}
    items = news("low"), news("high")
    pipeline.run(*items)
    slot = NOW.replace(hour=8, minute=0)
    pipeline.run(*items, now=slot + timedelta(days=7))
    assert pipeline.titles() == ["high", "low"]
    pipeline.run(*items, now=slot + timedelta(days=7, seconds=1))
    assert pipeline.titles() == ["high"]
    pipeline.run(*items, now=slot + timedelta(days=30))
    assert pipeline.titles() == ["high"]
    assert sorted(pipeline.ai.scored) == ["high", "low"]
    pipeline.run(now=slot + timedelta(days=30, seconds=1))
    assert pipeline.titles() == []


@pytest.mark.parametrize("reply", [
    RuntimeError("down"), AIProviderUnavailableError("signed out"), "Plain text", "[]",
    '{"text": "x"}', '{"digest": " "}', '{"digest": ["x"]}',
])
def test_digest_failure_still_publishes_items(pipeline, capsys, reply):
    pipeline.ai.digest_reply = reply
    pipeline.run(news("a"), news("b"))
    assert len(pipeline.titles()) == 2
    assert pipeline.read("topics/science.json")["digests"] == []
    assert capsys.readouterr().err.count("Digest failed for science") == 1
    assert len(pipeline.ai.digests) == (1 if isinstance(reply, AIProviderUnavailableError) else 3)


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


def test_limit_spreads_over_feeds_and_leaves_the_rest_for_later(pipeline, capsys):
    items = [
        news("old", published_at=NOW - timedelta(hours=2)),
        news("mid", published_at=NOW - timedelta(hours=1)),
        news("new"),
        news("match", metadata={"feed_name": "Other"}, published_at=NOW - timedelta(hours=3)),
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


def test_config_loads_and_only_the_arxiv_feeds_are_papers(tmp_path):
    storage = StorageManager(str(tmp_path), config_path=str(run.HERE / "config.json"))
    config = HorizonOrchestrator(storage.load_config(), storage, base_dir=run.HERE).config
    assert [f.name for f in config.sources.rss if f.enabled and f.category == "preprints"] == [
        "arXiv astro-ph", "arXiv cs.AI",
    ]
