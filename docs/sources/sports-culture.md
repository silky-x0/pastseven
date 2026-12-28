# Sources: Sports and Culture, Entertainment & Lifestyle

Draft Source lists for the `sports` and `culture-lifestyle` Topics. Every Source here needs no login and no API key, and Past Seven only shows a headline, a short summary and a link (ADR 0003).

**How it was checked (2026-12-28).** I fetched each feed with curl using Horizon's own RSS User-Agent, `Horizon/2.1.0 (+https://github.com/Thysrael/Horizon)`, because that is the one the pipeline will send. Some feeds were also fetched with a generic UA. A feed passed if it returned HTTP 200, parsed as RSS/Atom, and had entries from the last week. "Latest entry" is the newest `pubDate`/`updated` in the feed at check time. Terms notes come from each outlet's RSS page or site terms as fetched that day. Where I could not reach a terms page (403/404, or text loaded by JS), the note says so. Paywall notes are site-level (whether some or all articles sit behind a subscription). I did not test paywalls article by article.

## Horizon constraints found while checking

These affect how the snippets below can be used. They come from reading Horizon 2.1.0's source (`src/models.py`, `src/scrapers/`).

- **`gdelt` is a single object, not a list.** `SourcesConfig` has `gdelt: Optional[GDELTConfig]`. One config therefore holds at most one GDELT query, shared by all ten Topics. Per-Topic queries would need a Horizon change or several configs.
- **The User-Agent matters per outlet.** The Guardian returns 403 to a generic UA but 200 to Horizon's UA. CBC is the reverse: its server resets the connection for Horizon's UA (curl exit 92), so CBC was rejected. GDELT is fetched with httpx's default UA, not the RSS UA.
- **GDELT rate limits hard.** The DOC API allows one request every 5 seconds per IP. During this check it returned 429 on most attempts, even 60–120 s apart, probably because other jobs share the IP. Horizon retries once on 429.

## sports — Sports

News only. None of these are live-score feeds. ESPNcricinfo's `story` feed is news stories, not its live scorecards.

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| BBC Sport | rss | https://feeds.bbci.co.uk/sport/rss.xml | Broad UK/international desk: football, cricket, tennis, F1, rugby, athletics, with transfer and results stories | BBC feeds page: "We encourage the use of BBC News feeds as part of a website, however, we do require that the proper format and attribution is used." Business use of BBC content needs permission | None in UK; bbc.com has had a partial paywall for some US readers since 2025 | 2026-12-28, 2026-12-28 |
| ESPN | rss | https://www.espn.com/espn/rss/news | US leagues (NFL, NBA, MLB, NHL) plus college sports; the main US weight | RSS FAQ describes feeds as headline + excerpt with a link back, for use in news readers; no explicit reuse clause on that page; Disney site terms not checked | None | 2026-12-28, 2026-12-28 |
| ESPNcricinfo | rss | https://www.espncricinfo.com/rss/content/story/feeds/0.xml | The reference source for international cricket (Tests, IPL, BBL, county) | No explicit RSS terms found; Disney-owned like ESPN | None | 2026-12-28, 2026-12-28 |
| Sportstar (The Hindu group) | rss | https://sportstar.thehindu.com/feeder/default.rss | Indian and South Asian sport across cricket, football, hockey, badminton, chess, athletics | The Hindu's RSS page binds feed users to its RSS T&C ("By clicking the RSS button below You automatically agree to these T&C"), but the clauses are not in the static page; **read them before launch** | Partial (some premium articles) | 2026-12-28, 2026-12-28 |
| Autosport (F1) | rss | https://www.autosport.com/rss/f1/news/ | Authoritative F1 news: team, driver and regulation stories | Site terms forbid "any commercial use" of the website without written authorisation; no RSS-specific clause found. Past Seven is free, but **flag**: get a clear reading on whether a free public reader counts as commercial | Partial (Autosport Plus) | 2026-12-28, 2026-12-28 |
| Tennis Majors | rss | https://www.tennismajors.com/feed | Dedicated ATP/WTA tour news; BBC and ESPN only cover tennis lightly between Slams | No explicit terms found (terms page 404 at check) | None | 2026-12-28, 2026-12-28 |
| Planet Rugby | rss | https://www.planetrugby.com/feed | International rugby union: Six Nations, Rugby Championship, club rugby, selection news | Site terms: content for "personal, non-commercial use only"; any republication needs written consent. No RSS clause. **Flag**: headline + link is probably fine, but a summary is the grey area | None | 2026-12-28, 2026-12-28 |
| Cyclingnews | rss | https://www.cyclingnews.com/feeds.xml | Pro road, track and gravel cycling, an Olympic sport the generalists rarely cover | No explicit terms found (Future plc terms page text did not load) | Partial (membership tier) | 2026-12-28, 2026-12-28 |
| SCMP Sport | rss | https://www.scmp.com/rss/95/feed | East Asian view: Hong Kong, China, Asian football and Olympic sports | RSS page offers feeds for "news headlines" in news readers; site T&C had no RSS-specific clause | **Yes, metered paywall** | 2026-12-28, 2026-12-28 |
| ABC Sport (Australia) | rss | https://www.abc.net.au/news/feed/2942460/rss.xml | Australia and Oceania: cricket, AFL, NRL, netball, A-League | No explicit terms found (ABC conditions page 403 at check) | None | 2026-12-28, 2026-12-28 |
| France 24 Sport | rss | https://www.france24.com/en/sport/rss | European football, Africa (AFCON, African football), Tour de France, French sport | No explicit terms found (terms pages 403/404 at check) | None | 2026-12-28, 2026-12-28 |
| DW Sports | rss | https://rss.dw.com/rdf/rss-en-sports | German and European sport, including the Bundesliga and the business and politics of football | No explicit terms found (legal page 404 at check) | None | 2026-12-28, 2026-12-28 |

**Coverage gaps.** Africa only comes through France 24 and BBC. Pan-Olympic coverage (IOC, World Athletics, swimming) has no dedicated feed: Olympics.com, insidethegames and World Athletics all failed (see Rejected). International basketball outside the NBA is thin.

### Rejected (sports)

- **The Guardian (Sport/Football)**: the feeds work with Horizon's UA, but the site terms limit use to "your own personal and non-commercial use only" and refer aggregators to an NLA licence. It also overlaps heavily with BBC Sport.
- **CBC Sports**: the server resets the connection for Horizon's User-Agent (curl exit 92), so the pipeline cannot fetch it.
- **Motorsport.com F1**: same owner and much the same content as Autosport.
- **The Race**: works, but overlaps Autosport for F1; it is a possible swap if Autosport's terms fail.
- **Sky Sports**: works, but is UK-centric with heavy transfer-rumour volume; BBC covers the same ground.
- **ESPN Soccer / ESPN NBA / ESPN Tennis / ESPN Golf**: subsets of ESPN's top feed.
- **BBC Cricket / Tennis / F1 / Athletics**: subsets of BBC Sport.
- **The Hindu Sport**: same group as Sportstar.
- **Times of India Sport / NDTV Sports**: they work, but overlap Sportstar and lean on gossip and listicles.
- **RTE Sport**: works, but is Ireland-only.
- **Cricbuzz, ATP Tour, World Rugby, Olympics.com, insidethegames, FIFA, NBA.com, World Athletics, SBS, Eurosport, Golf Channel, SuperSport**: no working feed (404, 403, HTML instead of XML, or timeout).
- **Independent Sport**: the feed is malformed XML.
- **Eurohoops**: the XML is malformed (an unescaped `&` in the channel title). feedparser might tolerate it, but it is not reliable.
- **HoopsHype**: HTTP 402.
- **NYT Sports**: the feed is stale (newest entry from 2025) and the site is paywalled.
- **Al Jazeera**: no sport-only feed; the all-news feed belongs to other Topics.
- **Daily Maverick**: general news, not sport-specific.
- **GDELT (sports query)**: proposed query `(cricket OR rugby OR tennis OR "Formula 1") (appointed OR banned OR retires OR signs)`. It was not verified: every attempt returned 429.

### JSON (sports)

```json
{
  "rss": [
    {"name": "BBC Sport", "url": "https://feeds.bbci.co.uk/sport/rss.xml", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "ESPN", "url": "https://www.espn.com/espn/rss/news", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "ESPNcricinfo", "url": "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", "enabled": true, "category": "cricket", "profile": "sports"},
    {"name": "Sportstar", "url": "https://sportstar.thehindu.com/feeder/default.rss", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "Autosport F1", "url": "https://www.autosport.com/rss/f1/news/", "enabled": true, "category": "motorsport", "profile": "sports"},
    {"name": "Tennis Majors", "url": "https://www.tennismajors.com/feed", "enabled": true, "category": "tennis", "profile": "sports"},
    {"name": "Planet Rugby", "url": "https://www.planetrugby.com/feed", "enabled": true, "category": "rugby", "profile": "sports"},
    {"name": "Cyclingnews", "url": "https://www.cyclingnews.com/feeds.xml", "enabled": true, "category": "cycling", "profile": "sports"},
    {"name": "SCMP Sport", "url": "https://www.scmp.com/rss/95/feed", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "ABC Sport", "url": "https://www.abc.net.au/news/feed/2942460/rss.xml", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "France 24 Sport", "url": "https://www.france24.com/en/sport/rss", "enabled": true, "category": "sport", "profile": "sports"},
    {"name": "DW Sports", "url": "https://rss.dw.com/rdf/rss-en-sports", "enabled": true, "category": "sport", "profile": "sports"}
  ]
}
```

## culture-lifestyle — Culture, Entertainment & Lifestyle

| Name | Type | URL or query | Why it's here | Terms note | Paywall | Verified (date, latest entry) |
|---|---|---|---|---|---|---|
| BBC Entertainment & Arts | rss | https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml | Generalist culture desk covering film, TV, music, books and arts; low gossip | Same BBC feed statement as BBC Sport: use on websites encouraged with proper format and attribution | None in UK; partial for some US readers | 2026-12-28, 2026-12-27 |
| Variety | rss | https://variety.com/feed/ | Film and TV industry news: deals, box office, festivals, streaming | PMC terms: feeds of "story headlines" are offered for aggregators; "You must provide attribution"; no inserting ads into feed content and no further commercial exploitation | Partial (VIP+) | 2026-12-28, 2026-12-28 |
| Billboard | rss | https://www.billboard.com/feed/ | Music industry and charts, worldwide | PMC terms (same as Variety): attribution required, no ads in feed content, no commercial reuse | Partial (Billboard Pro) | 2026-12-28, 2026-12-28 |
| GamesIndustry.biz | rss | https://www.gamesindustry.biz/feed | Games business: studios, layoffs, acquisitions, platforms | No explicit terms found (terms page 403 at check) | None | 2026-12-28, 2026-12-27 |
| VGC (Video Games Chronicle) | rss | https://www.videogameschronicle.com/feed/ | Consumer gaming news (releases, hardware), independent of the big networks | No explicit terms found (terms page 403 at check) | None | 2026-12-28, 2026-12-27 |
| Literary Hub | rss | https://lithub.com/feed/ | Books and publishing: prizes, authors, the publishing industry | No explicit terms found | None | 2026-12-28, 2026-12-26 |
| Eater | rss | https://www.eater.com/rss/index.xml | Food and restaurant news, US-heavy, with some international city guides | Vox Media terms: no "commercial use of … any content" other than for "your own non-commercial purposes"; no RSS clause. **Flag**: a free public reader is probably within scope, but this is a grey area | None | 2026-12-28, 2026-12-23 |
| Skift | rss | https://skift.com/feed/ | Travel industry news: airlines, hotels, tourism trends | No explicit terms found (terms page 404 at check) | Partial (Skift Pro research) | 2026-12-28, 2026-12-26 |
| SCMP Lifestyle | rss | https://www.scmp.com/rss/94/feed | Asian culture and lifestyle: food, travel, arts, entertainment from Hong Kong and China | As SCMP Sport (feeds offered for headlines in news readers) | **Yes, metered paywall** | 2026-12-28, 2026-12-28 |
| The Hindu Entertainment | rss | https://www.thehindu.com/entertainment/feeder/default.rss | Indian film (Hindi, Tamil, Telugu, Malayalam), music and TV | As Sportstar: RSS T&C exist but their text is not in the static page; **read them before launch** | Partial (some premium articles) | 2026-12-28, 2026-12-28 |
| Anime News Network | rss | https://www.animenewsnetwork.com/news/rss.xml | Anime, manga and Japanese entertainment industry news | No explicit terms found (terms page 404 at check) | None | 2026-12-28, 2026-12-27 |

**Coverage gaps.** Consumer travel is only covered from the industry side (Skift). Food is US-heavy. Consumer and retail trends have no dedicated Source since Retail Dive was dropped. If a swap slot opens, CN Traveler (https://www.cntraveler.com/feed/rss) passed verification (2026-12-28, latest entry 2026-12-28) but was left out to keep the list at 12. Its terms were not checked.

### Rejected (culture-lifestyle)

- **The Guardian Culture / Books / Games / Travel**: the feeds work with Horizon's UA, but the site terms say "personal and non-commercial use only".
- **The Hollywood Reporter, Deadline, IndieWire, Rolling Stone**: they work, but come from the same owner (PMC) as Variety and Billboard and cover much the same stories.
- **Screen Rant**: works, but it is entertainment listicles and fan content, close to gossip.
- **Soompi**: works, but is fan-oriented K-pop/K-drama news that leans on gossip.
- **Dexerto**: works, but leans on influencer drama.
- **Kotaku, Polygon, Eurogamer, Rock Paper Shotgun**: they work, but duplicate VGC and GamesIndustry.biz. Eurogamer and RPS are owned by the same network as GamesIndustry.biz.
- **Pitchfork, NME, Stereogum, Consequence, NPR Music, Music Business Worldwide**: they work, but Billboard covers the news side of music. Pitchfork news is a possible swap if a non-US music voice is wanted.
- **Business of Fashion**: works, but most articles are behind its paywall.
- **The Art Newspaper, Artnet, Dezeen, Smithsonian**: they work, but sit outside the listed sub-areas. The Art Newspaper is a candidate if visual art is added to the Topic.
- **Retail Dive**: owner's terms forbid reproduction or redistribution without permission.
- **The Verge**: belongs to Technology.
- **CBC Arts**: CBC resets connections for Horizon's UA (see sports).
- **NPR Arts, Hindu Food, Hindu Books**: they work, but overlap BBC E&A and The Hindu Entertainment.
- **Publishers Weekly, Independent Culture**: the XML is malformed.
- **The Bookseller, Serious Eats, Lonely Planet, Food & Wine, Screen Daily, Japan Times Culture, ABC Arts**: no working feed (404, 403, 500, or HTML instead of XML).
- **Google News**: dropped, robots.txt blocks /rss/search and its terms allow personal use only.
- **GDELT (culture query)**: proposed query `("box office" OR "film festival" OR "video game" OR "Booker Prize" OR Grammy)` with `sourcelang:english`. It was not verified: every attempt returned 429. A one-word GDELT query (`cricket`) did return HTTP 200 with articles seen 2026-12-27, so the endpoint works. GDELT's terms page redirected to a blog page during the check, so its usage terms were not confirmed here. GDELT also returns titles only, with no summary, and links to every kind of outlet, tabloids included.

### JSON (culture-lifestyle)

```json
{
  "rss": [
    {"name": "BBC Entertainment & Arts", "url": "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml", "enabled": true, "category": "culture", "profile": "culture-lifestyle"},
    {"name": "Variety", "url": "https://variety.com/feed/", "enabled": true, "category": "film-tv", "profile": "culture-lifestyle"},
    {"name": "Billboard", "url": "https://www.billboard.com/feed/", "enabled": true, "category": "music", "profile": "culture-lifestyle"},
    {"name": "GamesIndustry.biz", "url": "https://www.gamesindustry.biz/feed", "enabled": true, "category": "gaming", "profile": "culture-lifestyle"},
    {"name": "VGC", "url": "https://www.videogameschronicle.com/feed/", "enabled": true, "category": "gaming", "profile": "culture-lifestyle"},
    {"name": "Literary Hub", "url": "https://lithub.com/feed/", "enabled": true, "category": "books", "profile": "culture-lifestyle"},
    {"name": "Eater", "url": "https://www.eater.com/rss/index.xml", "enabled": true, "category": "food", "profile": "culture-lifestyle"},
    {"name": "Skift", "url": "https://skift.com/feed/", "enabled": true, "category": "travel", "profile": "culture-lifestyle"},
    {"name": "SCMP Lifestyle", "url": "https://www.scmp.com/rss/94/feed", "enabled": true, "category": "lifestyle", "profile": "culture-lifestyle"},
    {"name": "The Hindu Entertainment", "url": "https://www.thehindu.com/entertainment/feeder/default.rss", "enabled": true, "category": "film-tv", "profile": "culture-lifestyle"},
    {"name": "Anime News Network", "url": "https://www.animenewsnetwork.com/news/rss.xml", "enabled": true, "category": "anime", "profile": "culture-lifestyle"}
  ]
}
```
