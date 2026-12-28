# Published JSON layout

Each scheduled Run publishes a small set of static JSON files, and the app reads only these. `meta.json` holds the Run cadence, the time of the last Run and the time of the next Run. `today.json` holds the Items from the last 24 hours across all Topics; it is small (about 50 KB) and feeds the home view. `topics/<id>.json` exists once per Topic and holds that Topic's Items and Digests for the last 30 days. The Topic ids are `technology`, `science`, `business-finance`, `politics-policy`, `world-geopolitics`, `legal-civic`, `health`, `environment`, `sports` and `culture-lifestyle`.

An Item is exported through an allowlist of fields, and nothing else is published: `id`, `topic`, `title`, `summary`, `score`, `source` (name and domain), `url`, `publishedAt` and `runAt`. The export always drops the Horizon fields `content`, `comments` and the Score `reason`. This enforces ADR 0003 (link-only Items, never full text) at the data layer.

All times are stored as UTC ISO 8601 timestamps. Runs fire at fixed UTC times: 00:00, 08:00 and 16:00 at launch, and the cadence can be changed. The app shows times in the Reader's local time zone, and "Today" means the Reader's local day.

Every Run writes a new Digest for a Topic only when it published at least 2 new Items for that Topic. A Digest covers only the Items its Run published for that Topic, so Digests never overlap; a Topic with 0 or 1 new Item in a Run gets no Digest for that Run, since a 1-Item Digest only repeats that Item's summary. Past Digests are never overwritten: each Run's Digest is stored under its Run time and published in `topics/<id>.json`, so a Reader can read the Digest of any past Run within the 30-day window. Digests drop out at the same 30-day cutoff as Items.

## Considered Options

- Per-Run files plus an index file: rejected, it means more requests and more client logic for the same data.
- One Digest per Topic, overwritten each Run: rejected, Readers must be able to see the Digests of past Runs.
- Exporting the full Horizon item and filtering in the client: rejected, it would publish full text and break ADR 0003.
- Rolling 24-hour Digest each Run: rejected, consecutive Digests would repeat about two thirds of their stories.

## Consequences

- Files grow with retention: each Topic file carries 30 days of Items and Digests.
- The export step is the single place that enforces the field allowlist.
- A later backend can serve the same layout without breaking the app.
