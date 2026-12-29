# Topics

Past Seven has 11 Topics. Each Item belongs to exactly one Topic.

| Id | Display name | Scope |
|---|---|---|
| `technology` | Technology | Products, companies, software, hardware, the AI industry, semiconductors, cybersecurity, startups. |
| `science` | Science | News about research findings: space, physics, chemistry, biology, maths, the human past. |
| `business-finance` | Business & Finance | Markets, earnings, central banks, inflation, M&A, fintech, personal finance (loans, taxes, mutual funds), product recalls. |
| `politics-policy` | Politics & Policy | Elections, legislation, governance, regulation. |
| `world-geopolitics` | World / Geopolitics | Cross-border conflicts, diplomacy, trade blocs, global summits, international crises, disasters and accidents of international note. |
| `legal-civic` | Legal, Crime & Civic | Courts, regulatory rulings, policing, municipal services, infrastructure. |
| `health` | Health | Public health, clinical trials, medicine, health policy. |
| `environment` | Environment | Climate policy, energy transitions, extreme weather, conservation. |
| `sports` | Sports | Transfers, leagues, tournaments, athlete profiles. News only, no live scores. |
| `culture-lifestyle` | Culture, Entertainment & Lifestyle | Film, TV, music, gaming, books, food, travel, consumer trends. |
| `research` | Research | New research papers from the preprint feeds, in any field. |

## How an Item gets its Topic

1. An Item from a preprint feed always goes to `research`, and nothing else does. These feeds have the category `preprints` in `pipeline/config.json`.
2. For every other Item the AI chooses one of the ten news Topics by the event itself, not by its Source. The definitions it uses are in `pipeline/scoring.md`.

Every Topic uses the same Threshold, which each Reader can change: 7.0 by default.
