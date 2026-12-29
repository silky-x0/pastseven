# Group scoring with our own prompts

Past Seven scores Items in groups of 10, with one prompt for news and one for research papers, instead of Horizon's analysis, which scores each Item alone with the prompt of the Topic its feed is pinned to. One AI call returns the Topic, the Score and the summary of every Item in the group. Every news Topic shares one set of scoring rules, and the AI picks the Topic. Papers come from feeds marked as preprints in the config and always go to `research`.

The reason is a measurement on labelled real headlines. Scored alone, only 1 of 12 newsworthy headlines reached 7. Scored in groups with the shared rules, 8 of 12 did, no junk scored above 3, and the Run used about 60% fewer tokens. In a group the AI can compare Items with each other, and the rules are sent once for 10 Items instead of once for each.

## Story grouping

One more AI call per Run groups the Items to be published into Stories, across all Topics. The Run then keeps at most two Items per Story: the one with the highest Score and the next best from a different Source. The AI gets only the Topic and title of each Item, and must name the event of a Story before it lists the Items.

- One call for all Topics, because the same event can appear in two Topics and separate calls cannot see that.
- The event comes first, because without it the AI grouped by theme: a strike on a gas carrier was hidden behind a politician's remark about the same strait.
- Titles only, because a title is enough to name the event and summaries only make the one call longer.
- What someone does because of an event is its own Story, because one Story around a very big event would hide most of the news about it.

Hiding separate news is worse than showing a repeat. So the prompt keeps Items apart when in doubt, a malformed Story is skipped, and when the call still fails after three tries the Run publishes every Item. The log shows each Item that was cut with the name of the event, so a wrong merge is easy to find.

## Considered Options

- Correct the ten per-Topic prompts and keep scoring Items alone: rejected, it leaves ten sets of rules to keep equal, nothing to compare an Item with, and the Topic fixed by the feed.
- Group the Items of each Topic in their own call, by title and summary: rejected, it grouped by theme and missed an event reported in two Topics.
- Let Horizon classify each Item before scoring it: rejected, it used about 2.5 times the tokens and did not raise the Scores enough.

## Consequences

- The measured result belongs to the exact wording of `pipeline/scoring.md` and `pipeline/research.md`, and Story grouping was tested with the exact wording of `pipeline/stories.md`. Measure again after changing any of these prompts, the model or the group size.
- An Item's Score depends a little on the rest of its group, so a group mixes Items from different feeds.
- The AI's answer is untrusted. An Item without a valid entry, or in a group that failed, is not marked as seen and the next Run scores it again. When no Item gets a Score, the Run fails and publishes nothing.
- Horizon still gathers, deduplicates and calls the AI. Its profiles, classification, analysis and selection are not used, so a version bump can no longer change our Scores through them.
- Horizon refuses to start without a set of profiles. The config names none, so it loads the ones it ships with, and nothing reads them.
