# Group scoring with our own prompts

Past Seven scores Items in groups of 10, with one prompt for news and one for research papers, instead of Horizon's analysis, which scores each Item alone with the prompt of the Topic its feed is pinned to. One AI call returns the Topic, the Score and the summary of every Item in the group. Every news Topic shares one set of scoring rules, and the AI picks the Topic. Papers come from feeds marked as preprints in the config and always go to `research`.

The reason is a measurement on labelled real headlines. Scored alone, only 1 of 12 newsworthy headlines reached 7. Scored in groups with the shared rules, 8 of 12 did, no junk scored above 3, and the Run used about 60% fewer tokens. In a group the AI can compare Items with each other, and the rules are sent once for 10 Items instead of once for each.

## Considered Options

- Correct the ten per-Topic prompts and keep scoring Items alone: rejected, it leaves ten sets of rules to keep equal, nothing to compare an Item with, and the Topic fixed by the feed.
- Let Horizon classify each Item before scoring it: rejected, it used about 2.5 times the tokens and did not raise the Scores enough.

## Consequences

- The measured result belongs to the exact wording of `pipeline/scoring.md` and `pipeline/research.md`. Measure again after changing either prompt, the model or the group size.
- An Item's Score depends a little on the rest of its group, so a group mixes Items from different feeds.
- The AI's answer is untrusted. An Item without a valid entry, or in a group that failed, is not marked as seen and the next Run scores it again. When no Item gets a Score, the Run fails and publishes nothing.
- Horizon still gathers, deduplicates and calls the AI. Its profiles, classification, analysis and selection are not used, so a version bump can no longer change our Scores through them.
- Horizon refuses to start without a set of profiles. The config names none, so it loads the ones it ships with, and nothing reads them.
