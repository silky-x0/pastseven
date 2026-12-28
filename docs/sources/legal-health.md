# Sources: Legal, Crime & Civic, Health and Environment

Draft Source lists for three Topics, ready for review. Every feed below was fetched on 2026-12-28 with curl. The request used Horizon's own RSS User-Agent (`Horizon/<version> (+https://github.com/Thysrael/Horizon)`), because that is what a Run sends. No personal data was sent. "Latest entry" is the newest date found in the feed's `pubDate`/`updated` fields.

Terms were read on each publisher's own terms, copyright or republishing page where reachable. Past Seven shows a headline, a short AI summary and a link (ADR 0003). Few terms pages mention RSS at all, so every Terms note quotes or sums up what the page actually says. Ratings:

- **OK**: public domain, Open Government Licence, or a reuse licence that clearly covers headline + link.
- **CAUTION**: generic "personal, non-commercial use" boilerplate or a full-text republishing licence. Nothing names RSS headlines + links. Low risk for a free, link-only app, but not an explicit grant.
- **RED FLAG**: the terms name RSS feeds as personal-only, or ban automated access to the site. These entries are in the JSON with `"enabled": false` so the owner decides.

## Horizon config constraints found

- `sources.gdelt` is a **single object**, not a list (`src/models.py`: `gdelt: Optional[GDELTConfig]`). A config holds one GDELT query, shared by all ten Topics. This file spends the GDELT slot on `environment`. Other Topics may need the slot more, so treat it as a proposal.
- `profile` accepts a string or a list of Topic ids on every source type, so one query can feed several Topics.
- GDELT `ArtList` returns a title and URL only, with no description. The AI scores those Items from the headline alone. Syndicated copies show up as duplicates (e.g. the same AAP story on two Australian regional sites).
- The GDELT DOC API allows one request per 5 seconds per IP. Two of four checks from this machine got HTTP 429 even when spaced minutes apart. Horizon retries on 429 within a budget (`src/scrapers/gdelt.py`), but a Run can come back empty.

## legal-civic: Legal, Crime & Civic

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| Courts and Tribunals Judiciary (England & Wales) | rss | https://www.judiciary.uk/feed/ | Official: judgments, sentencing remarks, judicial announcements (UK, non-US) | OK: Crown copyright under the Open Government Licence; must acknowledge source (judiciary.uk/copyright) | None | 2026-12-28, 2026-12-21 (Atom, 10 entries) |
| US Department of Justice press releases | rss | https://www.justice.gov/news/rss?type=press_release&m=1 | Official: federal prosecutions, settlements, civil-rights and antitrust actions | OK: US federal government work, public domain | None | 2026-12-28, 2026-12-23 (25 entries) |
| UK Competition and Markets Authority | rss | https://www.gov.uk/government/organisations/competition-and-markets-authority.atom | Official: regulatory rulings, merger decisions, consumer-law enforcement | OK: GOV.UK content under the Open Government Licence v3.0 | None | 2026-12-28, 2026-12-23 (Atom, 20 entries) |
| UN News: Law and Crime Prevention | rss | https://news.un.org/feed/subscribe/en/news/topic/law-and-crime-prevention/feed/rss.xml | International: ICJ/ICC, trafficking, rule of law | CAUTION: un.org copyright says material may not be reproduced except as its Terms allow; no RSS clause found | None | 2026-12-28, 2026-12-24 (30 entries) |
| SCOTUSblog | rss | https://www.scotusblog.com/feed/ | US Supreme Court cases, orders and opinions, reported as news | RED FLAG: Dispatch Media terms grant "personal, noncommercial use" only and ban automated tools that "scrape or download data from any web pages" | None | 2026-12-28, 2026-12-24 (25 entries) |
| The Marshall Project | rss | https://www.themarshallproject.org/rss/recent.rss | Nonprofit criminal-justice newsroom: policing, prisons, courts | CAUTION: stories are CC BY-NC-ND for republication (full text, no edits, credit). That licence is for full text; headline + link is less. Terms page returned 403 to curl, so it was not read directly | None | 2026-12-28, 2026-12-23 (50 entries) |
| The Guardian: Law | rss | https://www.theguardian.com/law/rss | UK and international courts, legal policy | RED FLAG: Guardian terms name RSS feeds and say use is "for your own personal and non-commercial use only" | None (reader contributions, no paywall) | 2026-12-28, 2026-12-27 (20 entries) |
| Route Fifty | rss | https://www.route-fifty.com/rss/all/ | US state and local government: municipal services, infrastructure, public workforce | CAUTION: GovExec terms say sites are "solely for your personal, non-commercial use"; no RSS clause | None | 2026-12-28, 2026-12-23 (20 entries) |
| Smart Cities Dive | rss | https://www.smartcitiesdive.com/feeds/news/ | Urban infrastructure, transit, utilities, city tech | RED FLAG: Industry Dive terms ban any "robot, spider, or other automatic device ... to access, acquire, copy, or monitor any portion" of the platform | None | 2026-12-28, 2026-12-23 (10 entries) |
| Bar and Bench | rss | https://www.barandbench.com/stories.rss | Indian Supreme Court and High Courts (non-US, high volume) | CAUTION: terms forbid use "for any purpose other than your own personal, non-commercial use" | None seen in feed; site sells subscriptions | 2026-12-28, 2026-12-28 (10 entries) |

### Rejected

- Google News: dropped, robots.txt blocks /rss/search and its terms allow personal use only.
- Courthouse News Service: feed returns HTTP 403 with a Cloudflare "Just a moment" challenge (anti-bot wall).
- Stateline: feed returns HTTP 403 with a Cloudflare challenge.
- JURIST: feed returns HTTP 403 to both a browser and the Horizon User-Agent.
- Lawfare: feed returns HTTP 403; also mostly analysis, not news.
- FTC press releases: feed URLs return 403 or 404.
- UK Supreme Court: no working RSS URL found (tried paths return 404).
- Supreme Court of Canada decisions RSS: HTTP 403.
- US Courts (uscourts.gov) news: no working feed URL found (404).
- European Court of Human Rights, Court of Justice of the EU: feed URLs redirect to HTML pages, no XML found.
- Europol news: no working feed URL found (404).
- LiveLaw: feed returns HTTP 500.
- ABA Journal, Governing: no working feed URL found.
- The Appeal: feed works (latest 2026-12-18), but it is advocacy-leaning and overlaps The Marshall Project.
- Bolts: feed works, but covers elections and local politics, which belong to Politics & Policy.
- The Guardian: UK crime (`/uk/ukcrime/rss`): feed works (latest 2026-12-28), but same outlet and terms as Guardian Law. Swap it in if crime coverage is thin.
- FBI national press releases: feed works (latest 2026-12-17), but the FBI is part of DOJ, so it is a near-duplicate.
- UK Ministry of Justice (GOV.UK Atom): feed works (latest 2026-12-24); mostly policy announcements, left out to avoid overlap with the Judiciary feed.

## health, environment: Health and Environment

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) | Profile |
|---|---|---|---|---|---|---|---|
| UN News: Health | rss | https://news.un.org/feed/subscribe/en/news/topic/health/feed/rss.xml | International: WHO statements, outbreaks, global health (stands in for WHO, whose feed is dead) | CAUTION: un.org copyright says material may not be reproduced except as its Terms allow; no RSS clause found | None | 2026-12-28, 2026-12-24 (30 entries) | `health` |
| CDC Online Newsroom | rss | https://tools.cdc.gov/api/v2/resources/media/132608.rss | Official US public-health announcements | OK: US federal government work, public domain | None | 2026-12-28, 2026-12-22 (1,848 entries, 1.4 MB per fetch) | `health` |
| FDA press releases | rss | https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml | Official: drug and device approvals, recalls, safety actions | OK: US federal government work, public domain | None | 2026-12-28, 2026-12-18 (20 entries) | `health` |
| European Medicines Agency news | rss | https://www.ema.europa.eu/en/news.xml | Official EU regulator: medicine approvals, safety reviews, trial outcomes | OK: EMA legal notice allows reproduction "for non-commercial and commercial purposes, provided that EMA is always acknowledged as the source" | None | 2026-12-28, 2026-12-21 (13 entries) | `health` |
| UK Health Security Agency | rss | https://www.gov.uk/government/organisations/uk-health-security-agency.atom | Official UK public health: outbreaks, vaccination, heat-health alerts | OK: GOV.UK content under the Open Government Licence v3.0 | None | 2026-12-28, 2026-12-24 (Atom, 20 entries) | `health` |
| KFF Health News | rss | https://kffhealthnews.org/feed/ | Nonprofit health-policy newsroom (US) | OK: KFF content is CC BY-NC-ND 4.0, and terms say "You may link to any content on kff.org without express permission" | None | 2026-12-28, 2026-12-24 (10 entries) | `health` |
| STAT | rss | https://www.statnews.com/feed/ | Clinical trials, biotech, FDA decisions | RED FLAG: terms limit use to "personal, noncommercial use", ban collecting content "using automated means", and bar use for developing software or training AI without consent | Partial: STAT+ stories are subscriber-only (24 STAT+ mentions in the feed) | 2026-12-28, 2026-12-28 (20 entries) | `health` |
| Carbon Brief | rss | https://www.carbonbrief.org/feed/ | UK-based climate science and policy news (non-US) | OK: site footer licenses content CC BY-NC-ND 4.0 | None | 2026-12-28, 2026-12-18 (12 entries; holiday pause) | `environment` |
| Inside Climate News | rss | https://insideclimatenews.org/feed/ | Nonprofit climate and energy newsroom | CAUTION: CC BY-NC-ND republishing guidelines ban bulk or automatic republishing and syndication to Google/Apple News. Those rules cover full text; headline + link is less | None | 2026-12-28, 2026-12-27 (10 entries) | `environment` |
| Canary Media | rss | https://www.canarymedia.com/rss.rss | Energy transition: grids, EVs, renewables, policy | CAUTION: CC BY-NC-ND full-text republishing only for nonprofits or approved partners; automated syndication banned. Those rules cover full text; headline + link is less | None | 2026-12-28, 2026-12-28 (100 entries) | `environment` |
| GDACS disaster alerts | rss | https://www.gdacs.org/xml/rss.xml | Official UN/EU alerts: cyclones, floods, earthquakes, droughts, worldwide | OK: European Commission reuse notice authorises reuse with acknowledgement; GDACS says alerts are "purely indicative". Many low-level green alerts, so the Threshold must do the filtering | None | 2026-12-28, 2026-12-28 (112 entries) | `environment` |
| NOAA news | rss | https://www.noaa.gov/rss.xml | Official US weather, climate and ocean announcements | OK: US federal government work, public domain | None | 2026-12-28, 2026-12-21 (10 entries) | `environment` |
| GDELT: extreme weather | gdelt | `(heatwave OR flood OR wildfire OR cyclone OR drought)`, language `english`, ArtList, 75 records | Worldwide extreme-weather coverage from thousands of outlets | OK: GDELT allows "unlimited and unrestricted use" for any use; must cite the GDELT Project and link to it. Rate limit noted above. Off at launch (`"enabled": false`): it is turned on only after a test Run from GitHub Actions shows it is not rate-limited | Varies by linked outlet | 2026-12-28, 2026-12-28T09:30Z (50 articles returned; 2 of 4 attempts got HTTP 429) | `environment` |

### Rejected

- WHO news RSS (`/rss-feeds/news-english.xml`): returns 200 but is stale. The newest entry is 2026-10-10 and the next is from 2020.
- WHO Disease Outbreak News: feed URLs return 404.
- ClinicalTrials.gov RSS (`/api/rss?cond=...`): works (236 entries in 14 days for "cancer" alone). Entries are trial registrations, not news, and would flood scoring. Trial results arrive through FDA, EMA and STAT instead.
- NIH news releases: HTTP 403.
- CIDRAP: HTTP 403.
- IEA news, IRENA: HTTP 403.
- Climate Home News: HTTP 403.
- WMO, Met Office, UNEP: no working feed URL found (404).
- NASA Earth Observatory: feed URL does not return XML.
- ReliefWeb updates RSS: HTTP 202 with no feed body.
- Copernicus Climate Change Service: feed works but is monthly (latest 2026-11-04).
- ECDC news (`/en/taxonomy/term/1244/feed`): works (latest 2026-12-21); left out because it overlaps EMA and UKHSA. Add it if EU outbreak news is thin.
- CDC MMWR: works (latest 2026-12-17), but it is a weekly scientific report that overlaps the CDC Newsroom.
- The Guardian: Environment: works (latest 2026-12-28), but Guardian terms limit RSS to personal, non-commercial use.
- UN News: Climate Change: works (latest 2026-12-22), but same outlet as UN News: Health and overlaps Carbon Brief.
- BBC Health, BBC Science & Environment: work (latest 2026-12-28 and 2026-12-27); left out to stay within 12; BBC feed terms were not checked.
- Health Policy Watch, Mongabay, Grist, NPR Health, NPR Climate: all work; left out because they overlap the chosen Sources.
- Electrek: works, but it is consumer EV and tech news, not energy policy.

## Horizon config snippet

Merge into `sources` in the Horizon config. RED FLAG Sources are present with `"enabled": false`. `gdelt` replaces any existing single object of the same name. It is also `"enabled": false` at launch and is turned on only after a test Run from GitHub Actions shows it is not rate-limited.

```json
{
  "rss": [
    {"name": "Courts and Tribunals Judiciary", "url": "https://www.judiciary.uk/feed/", "enabled": true, "category": "courts", "profile": "legal-civic"},
    {"name": "US DOJ press releases", "url": "https://www.justice.gov/news/rss?type=press_release&m=1", "enabled": true, "category": "enforcement", "profile": "legal-civic"},
    {"name": "UK Competition and Markets Authority", "url": "https://www.gov.uk/government/organisations/competition-and-markets-authority.atom", "enabled": true, "category": "regulators", "profile": "legal-civic"},
    {"name": "UN News: Law and Crime Prevention", "url": "https://news.un.org/feed/subscribe/en/news/topic/law-and-crime-prevention/feed/rss.xml", "enabled": true, "category": "legal-intl", "profile": "legal-civic"},
    {"name": "SCOTUSblog", "url": "https://www.scotusblog.com/feed/", "enabled": false, "category": "courts", "profile": "legal-civic"},
    {"name": "The Marshall Project", "url": "https://www.themarshallproject.org/rss/recent.rss", "enabled": true, "category": "criminal-justice", "profile": "legal-civic"},
    {"name": "The Guardian: Law", "url": "https://www.theguardian.com/law/rss", "enabled": false, "category": "courts", "profile": "legal-civic"},
    {"name": "Route Fifty", "url": "https://www.route-fifty.com/rss/all/", "enabled": true, "category": "civic", "profile": "legal-civic"},
    {"name": "Smart Cities Dive", "url": "https://www.smartcitiesdive.com/feeds/news/", "enabled": false, "category": "infrastructure", "profile": "legal-civic"},
    {"name": "Bar and Bench", "url": "https://www.barandbench.com/stories.rss", "enabled": true, "category": "legal-intl", "profile": "legal-civic"},

    {"name": "UN News: Health", "url": "https://news.un.org/feed/subscribe/en/news/topic/health/feed/rss.xml", "enabled": true, "category": "public-health", "profile": "health"},
    {"name": "CDC Online Newsroom", "url": "https://tools.cdc.gov/api/v2/resources/media/132608.rss", "enabled": true, "category": "public-health", "profile": "health"},
    {"name": "FDA press releases", "url": "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml", "enabled": true, "category": "regulators", "profile": "health"},
    {"name": "European Medicines Agency", "url": "https://www.ema.europa.eu/en/news.xml", "enabled": true, "category": "regulators", "profile": "health"},
    {"name": "UK Health Security Agency", "url": "https://www.gov.uk/government/organisations/uk-health-security-agency.atom", "enabled": true, "category": "public-health", "profile": "health"},
    {"name": "KFF Health News", "url": "https://kffhealthnews.org/feed/", "enabled": true, "category": "health-policy", "profile": "health"},
    {"name": "STAT", "url": "https://www.statnews.com/feed/", "enabled": false, "category": "clinical", "profile": "health"},
    {"name": "Carbon Brief", "url": "https://www.carbonbrief.org/feed/", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "Inside Climate News", "url": "https://insideclimatenews.org/feed/", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "Canary Media", "url": "https://www.canarymedia.com/rss.rss", "enabled": true, "category": "energy", "profile": "environment"},
    {"name": "GDACS disaster alerts", "url": "https://www.gdacs.org/xml/rss.xml", "enabled": true, "category": "extreme-weather", "profile": "environment"},
    {"name": "NOAA news", "url": "https://www.noaa.gov/rss.xml", "enabled": true, "category": "extreme-weather", "profile": "environment"}
  ],
  "gdelt": {
    "enabled": false,
    "query": "(heatwave OR flood OR wildfire OR cyclone OR drought)",
    "mode": "ArtList",
    "max_records": 75,
    "language": "english",
    "category": "news",
    "profile": "environment"
  }
}
```
