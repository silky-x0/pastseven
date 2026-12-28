# Source terms rule

Past Seven keeps Sources whose terms only allow "personal, non-commercial use" or forbid modification, because the app is free, has no ads, and shows only a headline, its own short summary and a link (ADR 0003); it never modifies or reposts the article. It rejects Sources whose terms explicitly ban redistribution or aggregation, or require a paid aggregator licence. Any Source is dropped at once if its publisher asks, and every Source is re-checked if ads or payments are ever added. Google News is not used: its robots.txt blocks `/rss/search` and its terms allow personal use only. GDELT is off until a test Run proves it is not rate-limited. Any AI provider used for scoring or summarising must not train on or retain the prompts sent to it, and candidate providers will be verified against this rule before selection. This is a practical judgment, not legal advice.

## Considered Options

- Drop every Source without an explicit grant: rejected, almost no publisher explicitly grants use of RSS headlines, so coverage would collapse.
- Ask each publisher for permission before launch: rejected for launch, it is slow; it can be done later for the largest Sources.
