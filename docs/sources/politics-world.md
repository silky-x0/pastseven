# Sources: Politics & Policy, World / Geopolitics

Draft Source lists for two Topics. Every Source here needs no login and no API key (see ADR 0003). Items show only a short summary and a link to the original.

## How this was checked

- Date checked: 2026-12-28, for every row.
- Each feed was fetched with curl using Horizon's own RSS User-Agent, `Horizon/2.1.0 (+https://github.com/Thysrael/Horizon)` (from `src/scrapers/rss.py` and `pyproject.toml` at Horizon's current `main`), so the result matches what a Run will see. No personal data was sent.
- "Verified" means HTTP 200, the body parses as RSS/Atom/RDF, and it has entries. "Latest entry" is the newest item date in the feed, in UTC.
- The User-Agent matters. The Guardian returns 403 to a browser User-Agent but 200 to Horizon's. CBC and the US State Department are the other way round: they work with a browser User-Agent and fail with Horizon's (see Rejected).
- Terms were read from each outlet's terms or RSS page, or the `<copyright>` element in the feed itself, where they could be found. "No explicit terms found" means no RSS or reuse clause was found. "Terms page not fetchable" means the page blocked automated requests (403).
- Terms flags: **OK** (permits showing headline + summary + link on a site), **Amber** (a condition Past Seven must meet, or wording that is unclear for a public app), **Red** (forbids this use; not in the JSON).

### Horizon config limits found

- In Horizon's `SourcesConfig`, `google_news` and `gdelt` are each **one object**, not a list. The whole config gets one Google News query and one GDELT query for all ten Topics.
- `profile` accepts a string or a list of strings, so one Source can feed more than one Topic.
- The JSON below uses the profile ids `politics-policy` and `world-geopolitics`. Those profiles must exist in Horizon's `profiles/` folder.

## politics-policy — Politics & Policy

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| BBC News – Politics | rss | `https://feeds.bbci.co.uk/news/politics/rss.xml` | UK public broadcaster; Westminster, elections, legislation | **Amber.** No current feed-specific terms found (BBC's feeds page dates from 2011). Earlier BBC feed terms let other sites show headlines with a "BBC News" credit and a link, and no BBC logos. | No | 2026-12-28, 2026-12-28 04:29 |
| PBS NewsHour – Politics | rss | `https://www.pbs.org/newshour/feeds/rss/politics` | US public broadcaster; Congress, White House, courts | No explicit NewsHour RSS terms found. Feed carries "NewsHour Productions LLC. All Rights Reserved." | No | 2026-12-28, 2026-12-28 09:43 |
| The Hill – News | rss | `https://thehill.com/homenews/feed/` | US centrist, Congress- and policy-focused | Terms page not fetchable (403); no RSS terms found elsewhere. | No | 2026-12-28, 2026-12-28 03:56 |
| Fox News – Politics | rss | `https://moxie.foxnews.com/google-publisher/politics.xml` | US right-of-centre balance; elections, Congress | **Amber.** RSS Terms of Use (foxnews.com/about/rss): "RSS feeds may be used only with platforms with a functional link which takes the viewer directly to the full article"; no ads targeted at the content; no intermediate page; "You may not edit or modify the RSS feeds in any manner whatsoever." Past Seven shows its own summary, which may count as modifying. | No | 2026-12-28, 2026-12-28 01:45 |
| Euractiv | rss | `https://www.euractiv.com/feed/` | EU policy and legislation, Brussels | Terms page not fetchable (403); no RSS terms found. | Free account needed for some articles; paid Euractiv+ / Pro tiers | 2026-12-28, 2026-12-28 08:30 |
| European Parliament – Press releases | rss | `https://www.europarl.europa.eu/rss/doc/press-releases/en.xml` | Official EU legislature: votes, adopted laws | **OK.** EP legal notice: reproduction authorised if the source is acknowledged, except where stated otherwise; no EP logo or trademarks without consent. | No | 2026-12-28, 2026-12-17 12:54 (quiet during the winter recess) |
| The White House – News | rss | `https://www.whitehouse.gov/news/feed/` | Official US executive: orders, statements, briefings | **OK.** US federal government work, public domain (17 U.S.C. 105); third-party material on the site excepted. | No | 2026-12-28, 2026-12-25 13:00 |
| ABC News (Australia) – Politics | rss | `https://www.abc.net.au/news/feed/51120/rss.xml` | Australian public broadcaster; Asia-Pacific politics | **Amber.** ABC Conditions of Use: "ABC Content is provided for your personal, non-commercial use only." Site-wide clause, not RSS-specific. | No | 2026-12-28, 2026-12-28 08:15 |
| The Hindu – National | rss | `https://www.thehindu.com/news/national/feeder/default.rss` | India: Parliament, states, elections, courts | **Amber.** Terms grant "a limited licence to access and make personal use of this site but not for commercial purposes." | Metered (about 10 free articles a month, then subscription) | 2026-12-28, 2026-12-28 09:23 |
| Daily Maverick | rss | `https://www.dailymaverick.co.za/dmrss/` | South Africa: government, parties, accountability reporting | Terms page not fetchable (403); no RSS terms found. Feed covers all sections, not just politics. | No ("all of our articles are available for anyone to read"; voluntary membership) | 2026-12-28, 2026-12-28 11:11 |
| Buenos Aires Times | rss | `https://www.batimes.com.ar/feed` | Argentina and Southern Cone politics, in English | No explicit terms found (terms page read, no RSS or reuse clause). | No | 2026-12-28, 2026-12-27 13:17 |
| The Jerusalem Post – Front page | rss | `https://www.jpost.com/rss/rssfeedsfrontpage.aspx` | Israel and Middle East politics; centre-right | No RSS clause found. Feed: "All rights reserved." Terms ask that news-ticker content credit the Post. | Some "Premium" articles | 2026-12-28, 2026-12-28 09:02 |

Wire coverage (Reuters, AP): neither has a public RSS feed. The only no-login route found is Google News, which is **Red** (see below).

## world-geopolitics — World / Geopolitics

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| BBC News – World | rss | `https://feeds.bbci.co.uk/news/world/rss.xml` | UK public broadcaster; broad global coverage | **Amber.** Same as BBC Politics above. | No | 2026-12-28, 2026-12-28 09:26 |
| Al Jazeera English | rss | `https://www.aljazeera.com/xml/rss/all.xml` | Qatar-based; Middle East, Global South view | No RSS clause found. General terms grant a "limited right to access, use and display this site". Feed: "© 2026 Al Jazeera Media Network". | No | 2026-12-28, 2026-12-28 09:06 |
| DW – World | rss | `https://rss.dw.com/rdf/rss-en-world` | German public broadcaster; Europe, Africa, Asia | No explicit terms found. | No | 2026-12-28, 2026-12-27 20:31 |
| France 24 (English) | rss | `https://www.france24.com/en/rss` | French public broadcaster; Africa, Middle East, Europe | No RSS clause found in France Médias Monde's general terms. | No | 2026-12-28, 2026-12-28 09:41 |
| UN News | rss | `https://news.un.org/feed/subscribe/en/news/all/rss.xml` | Official UN: Security Council, humanitarian crises, summits | **Amber.** UN welcomes use of UN News articles "in their entirety, without any edits and with proper credits", with a link back; another UN copyright page asks for permission. Unclear for summaries. | No | 2026-12-28, 2026-12-27 12:00 |
| The Diplomat | rss | `https://thediplomat.com/feed/` | Asia-Pacific security, China, South and Southeast Asia | No explicit terms found. | Metered (historically 5 free articles a month, then "Diplomat All-Access") | 2026-12-28, 2026-12-27 15:26 |
| CNA – Asia | rss | `https://www.channelnewsasia.com/rssfeeds/8395986` | Singapore public broadcaster; ASEAN, China, regional diplomacy | **Amber.** Mediacorp RSS terms (read on cna.id, Indonesian version): feed may not be edited or modified; display only with a working link to the full article on CNA; no ads tied to the feed. English page not read. | No | 2026-12-28, 2026-12-28 09:25 |
| AllAfrica – Latest | rss | `https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf` | Pan-African aggregator of many African outlets | **OK.** RSS page: free "as-is"; sites displaying the headlines must credit allAfrica.com and link to its home page or the feed's page. | Mostly free; some partner stories subscription-only | 2026-12-28, 2026-12-28 07:35 |
| MercoPress | rss | `https://en.mercopress.com/rss` | Latin America and South Atlantic; Mercosur, trade | **OK.** Feeds page: webmasters "are welcomed" to include MercoPress news; the only requirement is to keep the link back to the original article. | No | 2026-12-28, 2026-12-28 05:13 |
| RFE/RL | rss | `https://www.rferl.org/api/epiqq` | Eastern Europe, Russia, Ukraine, Central Asia, Iran | **Amber.** "Use Our Content" page welcomes reuse of text content, bars sale and ad use, prohibits using content to train AI systems, and permission can be revoked. Scoring and summarising is not training, but worth noting. | No | 2026-12-28, 2026-12-28 09:24 |
| Middle East Eye | rss | `https://www.middleeasteye.net/rss` | UK-based Middle East coverage; offsets the Israeli and Gulf outlets | No explicit terms found (terms page not read in full). | No | 2026-12-28, 2026-12-28 09:33 |
| WTO – Latest news | rss | `https://www.wto.org/library/rss/latest_news_e.xml` | Official trade body: disputes, trade blocs, ministerials | **Amber.** WTO material may be reproduced for non-commercial purposes with credit; commercial use needs written permission. No news-specific clause found. | No | 2026-12-28, 2026-12-22 00:00 (low volume) |

## Google News and GDELT

- **Google News (any query)**: **Red.** The feed's own `<copyright>` says: "This XML feed is made available solely for the purpose of rendering Google News results within a personal feed reader for personal, non-commercial use. Any other use of the feed is expressly prohibited." A test query `(election OR parliament OR summit OR sanctions) (site:reuters.com OR site:apnews.com)` returned HTTP 200 with 100 entries (53 AP, 47 Reuters; latest 2026-12-28 09:45). Links are `news.google.com/rss/articles/...` redirects, so Items would link to Google, not to the Source. Not in the JSON.
- **GDELT**: not verified. The DOC API returned HTTP 429 ("Please limit requests to one every 5 seconds") on every try, including after a 90 s gap and with both User-Agents. GDELT's own terms allow "unlimited and unrestricted use for any academic, commercial, or governmental use" with a citation and link to gdeltproject.org, so terms are OK if it can be reached. Runs from shared GitHub Actions IPs may hit the same 429. A query to try once it responds: `(election OR parliament OR summit OR sanctions OR ceasefire)` with `"language": "english"`, `"mode": "ArtList"`, `"max_records": 75`. Not in the JSON.

## Rejected

- **NPR Politics / NPR World**: **Red.** Feed `<copyright>`: "Copyright 2024 NPR - For Personal Use Only"; rights page limits feeds to personal, noncommercial use or a 501(c)(3) that is not a news organization. (Feeds verified 200, latest 2026-12-28.)
- **Africanews**: **Red.** Euronews/Africanews terms allow one personal copy and say "the use of any such material on any other website or computer environment is prohibited." (Feed verified 200.)
- **Euronews**: same terms as Africanews (Red), and close to DW and France 24.
- **Google News**: Red, see above.
- **Al-Monitor**: hard paywall (All-Access subscription); Readers could not open most links.
- **CBC Politics**: works with a browser User-Agent, but the server resets the connection (HTTP/2 INTERNAL_ERROR) for Horizon's.
- **US State Department press releases**: 403 for Horizon's User-Agent (200 with a browser one).
- **Politico Europe**: 403 (anti-bot).
- **Washington Examiner**: 403 (anti-bot).
- **Times of Israel**: 403 (anti-bot).
- **Arab News**: 403 (anti-bot).
- **India PIB (Press Information Bureau)**: 403.
- **The East African**: 403.
- **ReliefWeb**: HTTP 202 with an empty body (bot challenge).
- **Dawn (Pakistan)**: timed out after 40 s.
- **Kyodo News, The Spectator, CFR**: 404 at the tried feed URLs.
- **UN Press (press.un.org)**: returns HTML, not a feed.
- **VOA**: stale, latest entry 2025-03-15.
- **NHK World**: stale, latest entry 2026-08.
- **Crisis Group**: non-standard dates (`Friday, December 18, 2026 - 17:40`) that may not parse, Arabic entries mixed in, latest 2026-12-18.
- **Nikkei Asia**: paywall, and the feed has no entry dates.
- **SCMP, Foreign Policy**: metered paywalls; The Diplomat already covers Asian security.
- **Politico (US)**: verified, but overlaps The Hill.
- **Yonhap**: the `nk.xml` feed is North Korea only; the general feed is too broad.
- **GOV.UK all news**: covers every department; too broad.
- **GDELT**: not verified (HTTP 429), see above.

Verified but left out to keep the list short (all HTTP 200 with entries on 2026-12-28; terms not reviewed): Guardian Politics and World (`theguardian.com/politics/rss`, `/world/rss`; works only with Horizon's User-Agent), National Review, Reason, Mother Jones, UK Prime Minister's Office (`gov.uk/government/organisations/prime-ministers-office-10-downing-street.atom`), Government of Canada news, Premium Times (Nigeria), Rappler, Japan Times, Kyiv Independent (`kyivindependent.com/news-archive/rss/`), Mexico News Daily, European Commission press corner, War on the Rocks.

## Horizon config (JSON)

Only Sources verified above are included. Red Sources, Google News and the unverified GDELT are left out. Merge into `sources` in Horizon's config.

```json
{
  "rss": [
    {"name": "BBC News – Politics", "url": "https://feeds.bbci.co.uk/news/politics/rss.xml", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "PBS NewsHour – Politics", "url": "https://www.pbs.org/newshour/feeds/rss/politics", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "The Hill", "url": "https://thehill.com/homenews/feed/", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "Fox News – Politics", "url": "https://moxie.foxnews.com/google-publisher/politics.xml", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "Euractiv", "url": "https://www.euractiv.com/feed/", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "European Parliament – Press releases", "url": "https://www.europarl.europa.eu/rss/doc/press-releases/en.xml", "enabled": true, "category": "official", "profile": "politics-policy"},
    {"name": "The White House – News", "url": "https://www.whitehouse.gov/news/feed/", "enabled": true, "category": "official", "profile": "politics-policy"},
    {"name": "ABC News (Australia) – Politics", "url": "https://www.abc.net.au/news/feed/51120/rss.xml", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "The Hindu – National", "url": "https://www.thehindu.com/news/national/feeder/default.rss", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "Daily Maverick", "url": "https://www.dailymaverick.co.za/dmrss/", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "Buenos Aires Times", "url": "https://www.batimes.com.ar/feed", "enabled": true, "category": "politics", "profile": "politics-policy"},
    {"name": "The Jerusalem Post", "url": "https://www.jpost.com/rss/rssfeedsfrontpage.aspx", "enabled": true, "category": "politics", "profile": "politics-policy"},

    {"name": "BBC News – World", "url": "https://feeds.bbci.co.uk/news/world/rss.xml", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "Al Jazeera English", "url": "https://www.aljazeera.com/xml/rss/all.xml", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "DW – World", "url": "https://rss.dw.com/rdf/rss-en-world", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "France 24", "url": "https://www.france24.com/en/rss", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "UN News", "url": "https://news.un.org/feed/subscribe/en/news/all/rss.xml", "enabled": true, "category": "official", "profile": "world-geopolitics"},
    {"name": "The Diplomat", "url": "https://thediplomat.com/feed/", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "CNA – Asia", "url": "https://www.channelnewsasia.com/rssfeeds/8395986", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "AllAfrica", "url": "https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "MercoPress", "url": "https://en.mercopress.com/rss", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "RFE/RL", "url": "https://www.rferl.org/api/epiqq", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "Middle East Eye", "url": "https://www.middleeasteye.net/rss", "enabled": true, "category": "world", "profile": "world-geopolitics"},
    {"name": "WTO – Latest news", "url": "https://www.wto.org/library/rss/latest_news_e.xml", "enabled": true, "category": "official", "profile": "world-geopolitics"}
  ]
}
```

## Open points for review

- **"Modify" clauses (Fox, CNA, UN News)**: these forbid editing the feed or require articles in full. Past Seven shows its own short summary, not the feed text. Decide whether that counts as modifying, or ask the outlets.
- **Personal-use wording (ABC Australia, The Hindu)**: site-wide clauses, not RSS-specific. A free, ad-free public app is non-commercial but not "personal".
- **Mixed-topic feeds**: Daily Maverick, The Hindu, Jerusalem Post, Al Jazeera, France 24, AllAfrica and Middle East Eye cover more than their Topic. Pinning them to one profile sends off-topic Items into that Topic, unless Horizon's scoring or routing filters them. A candidate list (e.g. `["politics-policy", "world-geopolitics"]`) would let Horizon route by content.
- **Wire coverage**: with Google News Red and no public Reuters or AP feeds, there is no wire Source. France 24 (AFP-heavy) and the public broadcasters partly fill the gap.
- **GDELT**: re-check from another network before relying on it.
