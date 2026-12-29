# Sources: Technology, Science, Business & Finance

Draft Source lists for three Topics. Every Source here needs no login and no API key (see ADR 0003). Items show only a short summary and a link to the original.

## How this was checked

- Date checked: 2026-12-28, for every row.
- Each feed was fetched with curl using Horizon's own User-Agent, `Horizon/2.0 (+https://github.com/Thysrael/Horizon)`, so the result matches what a Run will see. No personal data was sent.
- "Verified" means HTTP 200, the body parses as RSS/Atom, and it has entries. "Latest entry" is the newest item date in the feed (UTC).
- Terms were read from each outlet's terms or RSS page where the page could be fetched. Quoted text is verbatim. "No explicit terms found" means the page was read and has no RSS or reuse clause. "Terms page not fetchable" means the page blocked automated access, so the terms are unknown, not clear.
- Terms flags: **OK** (permits showing headline + summary + link on a site), **Amber** (a condition Past Seven must meet, or wording that is unclear for a public app), **Red** (forbids this use; not in the JSON).

### Horizon config limits found

- In Horizon's `SourcesConfig`, `google_news` and `gdelt` are each **one object**, not a list. The whole config gets one Google News query and one GDELT query for all ten Topics. A query per Topic is not possible without changing Horizon.
- `profile` accepts a string or a list of strings, so one Source can feed more than one Topic.
- The JSON below uses the profile ids `technology`, `science` and `business-finance`, plus `politics-policy` and `world-geopolitics` for Hacker News. Those profiles must exist in Horizon's `profiles/` folder.
- A Source with a list profile, such as `["technology", "science"]`, covers both Topics. Horizon routes each of its Items to exactly one of the listed Topics.

## technology, science — Technology, Science

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) | Profile |
|---|---|---|---|---|---|---|---|
| TechCrunch | rss | `https://techcrunch.com/feed/` | Startups, funding, big-tech news | **OK.** RSS Terms of Use: "you are only permitted to display the content that is provided in the feed, with attribution to TechCrunch, and you must link to the full article". You must not add advertising to the feed or remove attribution or links. | No | 2026-12-28, 2026-12-27 22:15 | `technology` |
| The Register | rss | `https://www.theregister.com/headlines.atom` | UK enterprise IT, software, chips, security. Non-US view | No explicit terms found (syndication page read; terms page returned 404). | No | 2026-12-28, 2026-12-28 08:24 | `technology` |
| IEEE Spectrum | rss | `https://spectrum.ieee.org/feeds/feed.rss` | Engineering, hardware, semiconductors, from a professional body | Terms page not fetchable (IEEE site returned an empty 202 bot challenge). | No (metered on some articles) | 2026-12-28, 2026-12-26 15:00 | `technology`, `science` |
| MIT Technology Review | rss | `https://www.technologyreview.com/feed/` | AI, biotech, climate tech analysis | **Amber.** The Terms of Service cover "RSS feeds" but have no specific display or reuse clause. | Metered (a few free articles, then subscription) | 2026-12-28, 2026-12-25 10:00 | `technology`, `science` |
| EE Times | rss | `https://www.eetimes.com/feed/` | Semiconductor and electronics trade news | Terms page not fetchable (request failed). | No | 2026-12-28, 2026-12-28 09:15 | `technology` |
| BleepingComputer | rss | `https://www.bleepingcomputer.com/feed/` | Cybersecurity incidents, breaches, ransomware | No RSS clause found. The personal, non-commercial clause covers user "Contributions" (forum content), not the feed. | No | 2026-12-28, 2026-12-27 11:40 | `technology` |
| CISA Cybersecurity Advisories | rss | `https://www.cisa.gov/cybersecurity-advisories/all.xml` | Official US advisories and actively exploited vulnerabilities | **OK.** US federal government work, public domain by default (17 U.S.C. 105). Policy page returned 404, so this rests on the general rule. | No | 2026-12-28, 2026-12-23 12:00 | `technology` |
| arXiv cs.AI (API) | rss | `https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=50` | Research preprints in AI, the primary source behind many AI stories | **OK.** API Terms of Use: metadata (title, abstract, authors) is CC0. Make "no more than one request every three seconds", which one request per Run meets. Do not imply arXiv endorses Past Seven. "We encourage you to link to the abstract page." | No (open access) | 2026-12-28, 2026-12-24 18:59 (Atom). The RSS feed `rss.arxiv.org/rss/cs.AI` returned 0 items today because of the holiday and weekend skipDays, so the API is used instead. | `science` |
| ScienceDaily (Top Science) | rss | `https://www.sciencedaily.com/rss/top/science.xml` | Research breakthroughs across fields, from university press releases | **Amber.** RSS Terms of Use: "encourages the use of the RSS feeds to augment content on your own site … provided that you do not publish the full text". It also says "you may not edit or modify the text" and requires "Science Daily" as source attribution. Past Seven writes its own summary, so the Item should not present that summary as ScienceDaily's text, and must credit ScienceDaily. Advertising targeted at the RSS content is prohibited. | No | 2026-12-28, 2026-12-27 11:03 | `science`, `health`, `environment` |
| BBC News Technology | rss | `https://feeds.bbci.co.uk/news/technology/rss.xml` | Mainstream UK tech coverage. Non-US view | **OK.** BBC feeds page: "We encourage the use of BBC News feeds as part of a website", attributed as "BBC News" or "bbc.co.uk/news". No BBC logos. The page was last updated in 2011 and points to fuller Terms of Use. | No | 2026-12-28, 2026-12-28 03:37 | `technology` |
| SCMP Technology | rss | `https://www.scmp.com/rss/36/feed` | China and Asia tech, chips, the US–China tech race | No explicit RSS terms found in the terms and conditions. | Metered | 2026-12-28, 2026-12-28 09:01 | `technology` |
| Hacker News | hackernews | `fetch_top_stories: 30, min_score: 150` | What developers are discussing. Surfaces software and AI stories early, and carries general news too | No explicit terms for the public Firebase API (no key needed). The Items link to third-party sites. | No | 2026-12-28, topstories returned 500 ids; the top story had score 272 at 2026-12-28 07:38 | `technology`, `science`, `politics-policy`, `world-geopolitics` |

### Rejected (technology, science)

- **Ars Technica**, **Wired**: Condé Nast User Agreement says "You may not access visit, use and/or store the Service or any of its Content except for personal, noncommercial use." **Red** for a public app. Both feeds work (Ars latest 2026-12-25, Wired 2026-12-27).
- **Google News (any query)**: **Red.** The feed's own `<copyright>` says it "is made available solely for the purpose of rendering Google News results within a personal feed reader for personal, non-commercial use. Any other use of the feed is expressly prohibited." Links are also `news.google.com` redirects, not the original Source.
- **GDELT**: not verified. The API returned HTTP 429 ("limit requests to one every 5 seconds") on every try from this IP, even with 20–30 s gaps. GDELT presents itself as open data, but its terms page could not be read (the page has 585 characters of text). Re-check before adding it.
- **GitHub**: release and event feeds are too narrow for a general Topic. The unauthenticated API allows only 60 requests per hour.
- **Nature**: `nature.com/nature.rss` and `news.rss` returned 503 to automated requests (bot wall).
- **Science (AAAS) news**: the feed is a weekly keyword alert with no item dates.
- **EurekAlert**, **Heise English**: feed URLs returned 404.
- **Phys.org**: the feed works (latest 2026-12-27), but the terms page returned 403. It overlaps with ScienceDaily.
- **Nikkei Asia**: a general-news feed (mostly politics) with no item dates, and paywalled.
- **The Verge**, **Engadget**, **Tom's Hardware**, **The Next Web**, **The Hacker News**, **Krebs on Security**, **New Scientist**, **Quanta**, **Rest of World**, **DigiTimes**, **Guardian Technology/Science**, **BBC Science**, **NASA**, **SemiEngineering**, **CISA News**: the feeds work but overlap with chosen Sources. Their terms were not checked. They are spares if a chosen Source fails.

## business-finance — Business & Finance

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| CNBC Top News | rss | `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114` | US markets, earnings, big business news | No explicit RSS terms found in the NBCUniversal Terms of Service. | Some articles are CNBC Pro (paywalled) | 2026-12-28, 2026-12-28 09:35 |
| BBC News Business | rss | `https://feeds.bbci.co.uk/news/business/rss.xml` | UK and global business, the economy. Non-US view | **OK.** Same BBC feeds terms as above: use on a website is encouraged, with "BBC News" attribution and no logos. | No | 2026-12-28, 2026-12-28 09:25 |
| The Guardian Business | rss | `https://www.theguardian.com/uk/business/rss` | UK and European business, markets, economy | Terms page not fetchable (403 to automated requests). | No (asks for donations) | 2026-12-28, 2026-12-28 07:00 |
| The Guardian Money | rss | `https://www.theguardian.com/uk/money/rss` | Personal finance: mortgages, pensions, savings, tax (UK) | Terms page not fetchable (403 to automated requests). | No | 2026-12-28, 2026-12-28 07:00 |
| Kiplinger | rss | `https://www.kiplinger.com/feeds/all` | US personal finance: taxes, retirement, mutual funds, loans | Terms page not fetchable (404 at `/terms-conditions`; the publisher is Future plc). | Partly (some Kiplinger letters) | 2026-12-28, 2026-12-27 18:27 |
| TechCrunch Fintech | rss | `https://techcrunch.com/category/fintech/feed/` | Fintech startups, payments, funding rounds | **OK.** The TechCrunch RSS Terms of Use apply (display with attribution and a link; no ads in the feed). | No | 2026-12-28, 2026-12-16 22:40 |
| Federal Reserve press releases | rss | `https://www.federalreserve.gov/feeds/press_all.xml` | Official US central bank: rate decisions, bank rules | **OK.** "Unless otherwise indicated, information on Board's website is in the public domain and may be copied and distributed without permission." | No | 2026-12-28, 2026-12-21 21:00 |
| ECB press releases | rss | `https://www.ecb.europa.eu/rss/press.html` | Official euro-area central bank | **OK.** The disclaimer allows reproduction with the ECB acknowledged as the source. The exceptions are authored papers and resold documents. | No | 2026-12-28, 2026-12-24 08:00 |
| Bank of England news | rss | `https://www.bankofengland.co.uk/rss/news` | Official UK central bank: rates, inflation, financial stability | **Amber.** Resources may be shown "for personal use or internal use". Other reproduction needs a permission request form. Linking is allowed "in a way that is fair and legal". A headline + own summary + link is probably fine, but this is not explicit. Consider the permission form. | No | 2026-12-28, 2026-12-23 14:00 |
| SEC press releases | rss | `https://www.sec.gov/news/pressreleases.rss` | Official US markets regulator: enforcement, rules | **OK.** US federal government work, public domain by default (17 U.S.C. 105). The policy page returned 403. Note: SEC's fair-access policy asks bots to declare a contact in the User-Agent. Horizon's UA got HTTP 200 today, but SEC may block it later. | No | 2026-12-28, 2026-12-21 11:52 |
| Reserve Bank of India press releases | rss | `https://www.rbi.org.in/pressreleases_rss.xml` | Official central bank of a major non-Western economy | **OK.** "The material featured on this website may be reproduced accurately and without modification, subject to appropriate acknowledgement of the RBI as the source." | No | 2026-12-28, 2026-12-28 12:15 |
| SCMP Business | rss | `https://www.scmp.com/rss/92/feed` | China and Asia markets, companies, trade | No explicit RSS terms found in the terms and conditions. | Metered | 2026-12-28, 2026-12-28 09:01 |

### Rejected (business-finance)

- **Economic Times**, **Livemint** (India): **Red.** ET's terms say users "are permitted to make personal, non-commercial use of such content only, and are prohibited from aggregating, scraping, recreating or redistributing". Livemint licenses content "strictly for personal, non-commercial use". Both feeds work (latest 2026-12-28).
- **CNA Business** (Singapore): **Red.** CNA's RSS page says "This service is free and for personal, non-commercial use." The feed works (latest 2026-12-28).
- **Google News** (e.g. a Reuters/AP query): **Red**, for the same feed copyright notice as above. A test query `(site:reuters.com OR site:apnews.com) (markets OR earnings OR "central bank" OR inflation OR merger)` returned 99 fresh Reuters items, so it would fill the Reuters gap, but its terms forbid this use.
- **GDELT**: not verified (HTTP 429 on every try), as above.
- **MarketWatch**, **WSJ** (Dow Jones): **Amber/Red.** Dow Jones terms: "you may not access or use the Content, including … any Content made available through one of our RSS feeds, in any commercial product or service, without our express written consent." WSJ is also paywalled. MarketWatch overlaps with CNBC.
- **Financial Times**, **The Economist**: hard paywalls.
- **Seeking Alpha**: aggressive anti-bot measures and restrictive terms. Only 7 items.
- **Reuters**, **Bloomberg**: no public RSS. Bloomberg is behind an anti-bot wall.
- **BLS** (403 to automated requests), **IRS newsroom**, **IMF**, **Yahoo Finance**, **Investopedia** (404 at the tried feed URLs).
- **Finextra**: Cloudflare challenge ("Just a moment…").
- **MarketWatch MarketPulse** (latest 2025-07-03), **Moneycontrol** (latest 2024-04-23): stale.
- **CNBC Finance/Earnings**, **Fed monetary-only feed**, **BIS**, **CFPB**, **Fortune**, **Business Insider**, **NerdWallet**, **Al Jazeera**, **DW Business**: these work but overlap with chosen Sources, are low-volume, or have unchecked terms. They are spares.

## Horizon config snippet

Only Sources verified above are included. Sources flagged Red, and the unverified GDELT, are left out. Merge into `sources` in Horizon's config.

```json
{
  "rss": [
    {"name": "TechCrunch", "url": "https://techcrunch.com/feed/", "enabled": true, "category": "startups", "profile": "technology"},
    {"name": "The Register", "url": "https://www.theregister.com/headlines.atom", "enabled": true, "category": "it", "profile": "technology"},
    {"name": "IEEE Spectrum", "url": "https://spectrum.ieee.org/feeds/feed.rss", "enabled": true, "category": "engineering", "profile": ["technology", "science"]},
    {"name": "MIT Technology Review", "url": "https://www.technologyreview.com/feed/", "enabled": true, "category": "ai", "profile": ["technology", "science"]},
    {"name": "EE Times", "url": "https://www.eetimes.com/feed/", "enabled": true, "category": "semiconductors", "profile": "technology"},
    {"name": "BleepingComputer", "url": "https://www.bleepingcomputer.com/feed/", "enabled": true, "category": "security", "profile": "technology"},
    {"name": "CISA Advisories", "url": "https://www.cisa.gov/cybersecurity-advisories/all.xml", "enabled": true, "category": "security", "profile": "technology"},
    {"name": "arXiv cs.AI", "url": "https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=50", "enabled": true, "category": "research", "profile": "science"},
    {"name": "ScienceDaily", "url": "https://www.sciencedaily.com/rss/top/science.xml", "enabled": true, "category": "research", "profile": ["science", "health", "environment"]},
    {"name": "BBC News Technology", "url": "https://feeds.bbci.co.uk/news/technology/rss.xml", "enabled": true, "category": "tech", "profile": "technology"},
    {"name": "SCMP Technology", "url": "https://www.scmp.com/rss/36/feed", "enabled": true, "category": "tech-asia", "profile": "technology"},

    {"name": "CNBC Top News", "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114", "enabled": true, "category": "markets", "profile": "business-finance"},
    {"name": "BBC News Business", "url": "https://feeds.bbci.co.uk/news/business/rss.xml", "enabled": true, "category": "business", "profile": "business-finance"},
    {"name": "The Guardian Business", "url": "https://www.theguardian.com/uk/business/rss", "enabled": true, "category": "business", "profile": "business-finance"},
    {"name": "The Guardian Money", "url": "https://www.theguardian.com/uk/money/rss", "enabled": true, "category": "personal-finance", "profile": "business-finance"},
    {"name": "Kiplinger", "url": "https://www.kiplinger.com/feeds/all", "enabled": true, "category": "personal-finance", "profile": "business-finance"},
    {"name": "TechCrunch Fintech", "url": "https://techcrunch.com/category/fintech/feed/", "enabled": true, "category": "fintech", "profile": "business-finance"},
    {"name": "Federal Reserve", "url": "https://www.federalreserve.gov/feeds/press_all.xml", "enabled": true, "category": "central-banks", "profile": "business-finance"},
    {"name": "ECB Press", "url": "https://www.ecb.europa.eu/rss/press.html", "enabled": true, "category": "central-banks", "profile": "business-finance"},
    {"name": "Bank of England", "url": "https://www.bankofengland.co.uk/rss/news", "enabled": true, "category": "central-banks", "profile": "business-finance"},
    {"name": "SEC Press Releases", "url": "https://www.sec.gov/news/pressreleases.rss", "enabled": true, "category": "regulators", "profile": "business-finance"},
    {"name": "Reserve Bank of India", "url": "https://www.rbi.org.in/pressreleases_rss.xml", "enabled": true, "category": "central-banks", "profile": "business-finance"},
    {"name": "SCMP Business", "url": "https://www.scmp.com/rss/92/feed", "enabled": true, "category": "business-asia", "profile": "business-finance"}
  ],
  "hackernews": {
    "enabled": true,
    "fetch_top_stories": 30,
    "min_score": 150,
    "category": "hn",
    "profile": ["technology", "science", "politics-policy", "world-geopolitics"]
  }
}
```

## Open questions

- **Bank of England (Amber)**: use it as is, or submit the BoE permission request form first?
- **Unknown terms** (Guardian, IEEE, EE Times, Kiplinger): the terms pages blocked automated reads. Someone should read them in a browser before launch.
- **Google News and GDELT**: Google News is ruled out by its own feed notice. GDELT needs a re-check from another network. Remember that Horizon allows only one query of each type for the whole config.
