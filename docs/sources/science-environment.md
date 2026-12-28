# Sources: more Science and Environment

Draft Source lists that add to `science` and `environment`. They do not repeat the Sources already in `tech-business.md` (IEEE Spectrum, MIT Technology Review, arXiv cs.AI, ScienceDaily, Hacker News) or `legal-health.md` (Carbon Brief, Inside Climate News, Canary Media, GDACS, NOAA, GDELT).

## How this was checked

- Date checked: 2026-12-28, for every row.
- Each feed was fetched with curl using Horizon's User-Agent, `Horizon/2.1.0 (+https://github.com/Thysrael/Horizon)`, so the result matches what a Run will see. No personal data was sent.
- "Verified" means HTTP 200, the body parses as RSS or Atom, and the newest entry is from the last 7 days (on or after 2026-12-21). "Latest entry" is the newest `pubDate`/`updated` in the feed, in UTC. Many publishers slow down over the holidays, so a few feeds are close to the 7-day line.
- Terms were read on each publisher's own terms, copyright or republishing page where it could be fetched. Quotes are verbatim. "No explicit terms found" means either the page was read and has no reuse clause, or no terms page could be reached (the row says which).
- Scope, from `docs/topics.md` and the brief: `science` is non-medical, non-climate research (space, physics, chemistry, biology, maths, AI and computer-science research). `environment` is climate policy, energy transitions, extreme weather and conservation, including climate research. Medical studies go to `health`.

Ratings:

- **OK**: public domain, Open Government Licence, a Creative Commons licence, or a republishing policy that clearly covers headline + link.
- **CAUTION**: "personal, non-commercial use" boilerplate, a full-text republishing rule, or no terms found. The owner's rule keeps these: the app is free with no ads, and Items show only a headline, our own summary and a link.
- **RED**: the terms explicitly ban redistribution, publishing site material, aggregation or automated access, or require a licence for this kind of use. These are in the Rejected lists, not in the JSON.

## science: Science

| Name | URL | Why it's here | Terms note | Paywall | Verified (date, latest entry) | Profile |
|---|---|---|---|---|---|---|
| NASA news releases | `https://www.nasa.gov/news-release/feed/` | Official space agency: missions, launches, discoveries. Also carries Astronomy Picture of the Day and Earth Observatory posts | **OK.** US federal government work. NASA media guidelines: "News outlets, schools, and text-book authors may use NASA content without needing explicit permission", provided use does not imply endorsement | None | 2026-12-28, 2026-12-28 05:05 (10 items) | `["science", "environment"]` |
| Phys.org | `https://phys.org/rss-feed/` | High-volume research news: physics, chemistry, space, biology, earth science | **CAUTION.** Science X terms (sciencex.com/help/terms/): no use "except for your own personal, non-commercial use"; a "No AI Training" section says content "shall not be used for training, development, or enhancement of machine learning, large language models" without permission. Past Seven scores and summarises with an LLM but does not train one; check the LLM provider does not train on inputs. Overlaps ScienceDaily | None | 2026-12-28, 2026-12-27 22:00 (30 items) | `["science", "environment"]` |
| The Conversation: Science | `https://theconversation.com/global/topics/science-74/articles.atom` | Researchers writing about their own fields, many countries (UK, Australia, Africa, US editions) | **OK.** Republishing guidelines: articles are under "Creative Commons — Attribution/No derivatives", and you can quote authors "provided you include a link back to the article URL" | None | 2026-12-28, 2026-12-27 08:12 (Atom, 25 entries) | `["science", "health", "environment"]` |
| Science News | `https://www.sciencenews.org/feed` | Nonprofit (Society for Science) news across all fields | **CAUTION.** No explicit terms found: the terms page returned HTTP 403 and the Society for Science terms URL returned 404 | None seen | 2026-12-28, 2026-12-24 16:00 (20 items) | `["science", "health", "environment"]` |
| Universe Today | `https://www.universetoday.com/feed/` | Space and astronomy news | **OK.** Site footer: "This work is licensed under a Creative Commons Attribution 4.0 International License" | None (ad-free, reader-funded) | 2026-12-28, 2026-12-28 03:17 (20 items) | `science` |
| Knowable Magazine | `https://knowablemagazine.org/rss` | Explainers on new research, from Annual Reviews | **CAUTION.** No explicit terms found: the republish page returned HTTP 403 and the terms URL returned 404 | None | 2026-12-28, 2026-12-23 06:00 (20 items) | `["science", "health", "environment"]` |
| Eos (AGU) | `https://eos.org/feed` | American Geophysical Union news: earth and space science, geology, oceans, atmosphere | **OK.** Feed items carry "Text © 2026. The authors. CC BY-NC-ND 3.0" or "Text © 2026. AGU. CC BY-NC-ND 3.0". No terms page found (guessed URLs returned 404) | None | 2026-12-28, 2026-12-23 15:35 (15 items) | `["science", "environment"]` |
| arXiv astro-ph (API) | `https://export.arxiv.org/api/query?search_query=cat:astro-ph*&sortBy=submittedDate&sortOrder=descending&max_results=50` | Astronomy and astrophysics preprints, the primary source behind many space stories. All 50 entries checked are `astro-ph.*` | **OK.** Same arXiv API terms as arXiv cs.AI in `tech-business.md`: metadata is CC0, at most one request every three seconds | None (open access) | 2026-12-28, 2026-12-24 18:55 (Atom, 50 entries; no new submissions over the holiday) | `science` |
| The Planetary Society | `https://www.planetary.org/rss/articles` | Planetary science, missions and space policy, from a nonprofit | **CAUTION.** No explicit terms found: the site links only a privacy policy, and `/terms` and `/terms-of-use` returned 404 | None | 2026-12-28, 2026-12-25 08:00 (50 items) | `science` |
| Nautilus | `https://nautil.us/feed/` | Long-form science stories: biology, physics, evolution, maths | **CAUTION.** No explicit terms found: the footer's terms page (fragmnt.com/terms-of-use) returned HTTP 403 | Not verified; no member or paywall markers in the feed | 2026-12-28, 2026-12-27 13:00 (10 items) | `science` |

### Rejected (science)

- **Quanta Magazine**: **RED.** Terms (quantamagazine.org/terms-conditions/) allow "personal, non-commercial use only", and say you must not "reproduce, distribute ... republish" or do "systematic or automated data collection ... scraping, data mining". The feed works (latest 2026-12-23, 5 items).
- **ESA**: **RED.** Terms: "ESA does not grant the right to resell or redistribute any information ... or to compile or create derivative works from material on its website." The feeds work (Space Science and Top News, latest 2026-12-23).
- **Space.com**, **Live Science** (Future plc): **RED.** Future's UK terms have a "NO TEXT OR DATA MINING, OR WEB SCRAPING" section that covers AI systems and reserves rights under Article 4(3) of EU Directive 2019/790, and say commercial use needs a licence. Feeds work (latest 2026-12-27 and 2026-12-28).
- **Scientific American**: **RED.** Terms grant use "for your personal and noncommercial use" only, say "No other use of any of the contents of the site is licensed", and "All Text and Datamining (TDM) rights reserved". Metered paywall. Feed works (latest 2026-12-27).
- **ScienceAlert**: **RED.** Terms ban using "any 'intelligent agent' software, spider, scraper, engine or other device to search or navigate the Site", and say you may not "publish, broadcast, distribute" site material. Feed works (latest 2026-12-28).
- **Physics World** (IOP Publishing): **RED.** IOP copyright page: other websites must "link to the homepage of this website rather than reproducing the items"; using its material "for AI-related purposes" needs a licence; "Systematic downloading of files is prohibited". Feed works (latest 2026-12-28, 160 items).
- **Undark**: **RED.** Terms: "you may not copy, reproduce, publish transmit ... without the express, written consent of Undark and/or MIT"; republishing page: "You are not permitted to redistribute our articles to other publishers." Feed works (latest 2026-12-28). It also covers health.
- **New Scientist**: feed works (latest 2026-12-28), but the terms page returned HTTP 406 to curl and blocked the fetch tool, and much of the site is for subscribers. Not added until its terms and paywall can be checked.
- **Ars Technica Science**: Condé Nast terms limit use to "personal, noncommercial use", already rated Red in `tech-business.md`. Feed works (latest 2026-12-24).
- **Nature**, **Nature News**: HTTP 503 to automated requests (bot wall).
- **Science (AAAS) news**: RDF feed with 10 items and no item dates.
- **The Conversation: global science** (`/global/science/articles.atom`): HTTP 404. The topic feed above is used instead.
- **ESO**: feed works but is stale (latest 2026-12-18).
- **NSF news**: feed works but is stale (latest 2026-12-14).
- **NASA Science** (`science.nasa.gov/feed/`): returns 200 but is not well-formed XML.
- **JPL news**, **APS Physics**, **Sky & Telescope**, **PLOS blogs**, **Cosmos**: HTTP 403.
- **CERN**, **Max Planck Society**, **EurekAlert**, **Chemistry World** (`/rss/news`), **C&EN**: no working feed URL found (404). Chemistry World `/rss` returns an HTML page.
- **DW Science**: one item only.
- **Smithsonian Science & Nature**, **SpaceNews**: feeds work (latest 2026-12-22 for both); terms not checked. SpaceNews is mostly space industry, which fits `technology`. Spares.
- **arXiv math** (API): works (latest 2026-12-24, 50 entries); left out because maths preprint titles rarely make news on their own. A spare if maths coverage is wanted.
- **ABC (Australia)**: the feed id tried (45910) is Top Stories, not science, and the ABC terms page returned 403.

## environment: Environment

| Name | URL | Why it's here | Terms note | Paywall | Verified (date, latest entry) | Profile |
|---|---|---|---|---|---|---|
| Mongabay | `https://news.mongabay.com/feed/` | Conservation, forests, oceans, wildlife; strong on the tropics (Latin America, Africa, Southeast Asia) | **OK.** Creative Commons page (news.mongabay.com/copyright/creative-commons/): stories are "licensed under a Creative Commons Attribution-NoDerivatives 4.0 International License" and must "link back to the specific web address of the article". Older terms (mongabay.com/terms) say "personal, informational, and non-commercial purposes only" | None | 2026-12-28, 2026-12-28 07:46 (32 items) | `environment` |
| Mongabay India | `https://india.mongabay.com/feed/` | Indian environment, energy and conservation news | **OK.** Same publisher and licence as Mongabay | None | 2026-12-28, 2026-12-28 14:15 as labelled (20 items). That is later than the fetch time (10:43 UTC), so the feed likely stamps Indian time as `+0000`; the next entry is 2026-12-25 | `environment` |
| Yale Environment 360 | `https://e360.yale.edu/feed.xml` | Reporting and analysis on climate, biodiversity and energy, from the Yale School of the Environment | **CAUTION.** About page: "Online and print republication of Yale Environment 360 content is not allowed without written consent." That covers full republication; headline + link is less. No separate terms page | None | 2026-12-28, 2026-12-28 08:00 (100 items) | `environment` |
| The Conversation: Environment (UK) | `https://theconversation.com/uk/environment/articles.atom` | Researchers on climate, energy and nature | **OK.** Same CC BY-ND republishing guidelines as The Conversation: Science | None | 2026-12-28, 2026-12-27 08:11 (Atom, 25 entries) | `environment` |
| Dialogue Earth | `https://dialogue.earth/en/feed/` | Climate and environment in China, South Asia, Latin America (formerly China Dialogue and The Third Pole) | **OK.** Republishing page: "all our written content comes under the Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY NC ND) licence" | None | 2026-12-28, 2026-12-23 18:31 (10 items) | `environment` |
| RenewEconomy | `https://reneweconomy.com.au/feed/` | Australian energy transition: grids, renewables, storage, policy | **CAUTION.** Terms: you may use the site "in the normal manner and may also print one copy of any page within the Site for your own personal, non-commercial use". No RSS clause | None | 2026-12-28, 2026-12-24 04:30 (10 items) | `environment` |
| pv magazine (global) | `https://www.pv-magazine.com/feed/` | Solar and storage markets and policy, worldwide | **CAUTION.** No explicit terms found: the page read (pv-magazine.com/legal/terms-conditions/) covers advertising orders only, with no content-reuse clause | None | 2026-12-28, 2026-12-28 10:00 (10 items) | `environment` |
| DeSmog | `https://www.desmog.com/feed/` | Investigations into climate misinformation and fossil-fuel lobbying | **OK.** Republishing guidelines allow republishing with credit and a link back to "either our home page or the article URL"; "You may not systematically republish all of our articles" (full text) | None | 2026-12-28, 2026-12-23 15:00 (10 items) | `environment` |
| Eco-Business | `https://www.eco-business.com/feeds/news/` | Sustainability, climate and energy in Asia-Pacific (Singapore-based) | **OK.** Republishing guidelines: "Extracts: you can run the first few lines or paragraphs of the article and then say: 'Read the full article on Eco-Business' with a link back"; "You can't systematically republish all our articles, nor frame the content of our site" | Some subscription products (EB Enterprise); news is free | 2026-12-28, 2026-12-24 04:15 (20 items) | `environment` |
| UK Department for Energy Security and Net Zero | `https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=department-for-energy-security-and-net-zero` | Official UK energy and net-zero policy | **OK.** GOV.UK content under the Open Government Licence v3.0 | None | 2026-12-28, 2026-12-28 00:01 (Atom, 20 entries) | `environment` |
| UK Environment Agency | `https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=environment-agency` | Official: floods, river pollution, water companies, waste crime in England | **OK.** GOV.UK content under the Open Government Licence v3.0 | None | 2026-12-28, 2026-12-24 09:59 (Atom, 20 entries) | `["environment", "legal-civic"]` |
| US EIA: Today in Energy | `https://www.eia.gov/rss/todayinenergy.xml` | Official US energy data briefs: oil, gas, power, renewables | **OK.** US federal government work, public domain | None | 2026-12-28, 2026-12-21 14:00 (21 items; inside the 7-day window by a few hours, holiday pause) | `["environment", "business-finance"]` |

The GOV.UK organisation feeds (`/government/organisations/<org>.atom`) also work, but they mix in guidance pages such as "River Thames: lock keeper service". The `news-and-communications` search feeds above carry only news.

### Rejected (environment)

- **Grist**: **RED.** Terms: "RSS is a free service offered by Grist for private, non-commercial use only. Any other uses are strictly prohibited", and "For web posting, reprint, syndication or licensing requests for Grist material, please contact us." Feed works (latest 2026-12-23).
- **Earth.org**: **RED.** Terms restrict "publishing any of our Site material in any media" and "engaging in any data mining, data harvesting, data extracting". Feed works (latest 2026-12-26).
- **Down To Earth (India)**: `/feed` has only 2 items; `/rss/environment` and `/rss/climate-change` return HTML pages. Its terms say users may not "publish, transmit ... reproduce ... distribute, perform, display" any Content.
- **Climate Home News**: HTTP 403 (also rejected in `legal-health.md`).
- **IEA news**: HTTP 404 at `/api/rss/news` (403 in `legal-health.md`).
- **The Third Pole**, **WRI**, **Earth Negotiations Bulletin**, **EcoWatch**, **Energy-Storage.news** (site pages): HTTP 403. The Energy-Storage.news feed itself works (latest 2026-12-24, 300 items, 386 KB), but its terms could not be read. The Third Pole is now part of Dialogue Earth.
- **The Conversation: Environment (global)**: works, but the latest entry is 2026-12-21 19:11, at the edge of the 7-day window; the UK feed above is fresher. The US environment feed is stale (latest 2026-12-18).
- **Clean Energy Wire**: stale (latest 2026-12-18).
- **Hakai Magazine**: stale (latest 2024-12-27). **IUCN** (2022), **FloodList** (2024), **IISD SDG Knowledge Hub** (2023): stale.
- **UNFCCC**: `/rss.xml` returns a 212-byte HTML page. **Ember**: feed has 0 items.
- **Climate Central**, **Heatmap**, **European Environment Agency**: no working feed URL found (404). **US EPA news releases**: HTTP 405.
- **The Revelator**: works but at the edge of the window (latest 2026-12-21 15:00); terms not checked. A spare for conservation.
- **DW Environment**: works (latest 2026-12-22), but DW blocked the terms fetch. A spare.
- **CleanTechnica**, **Electrive**: feeds work (latest 2026-12-28 and 2026-12-27); mostly EV and consumer clean-tech, closer to `technology`. CleanTechnica's terms page did not load.

## Coverage gaps

- **Maths**: no maths news Source survived. Quanta was the obvious one and is RED. arXiv math is a spare.
- **Chemistry**: no dedicated Source. Chemistry World and C&EN have no working feed. Phys.org and Science News carry some chemistry.
- **Physics**: no dedicated Source. Physics World is RED, APS Physics and CERN have no usable feed. Phys.org and arXiv are the main route.
- **European space**: ESA is RED and ESO is stale, so space news leans on NASA, Universe Today and the Planetary Society.
- **Science outside the US and UK**: The Conversation is the only multi-region science Source here. ABC (Australia) needs a working science feed id.
- **Environment in Africa and the Middle East**: Mongabay covers African forests and wildlife, but no Africa- or Middle East-based environment newsroom was found with a working feed.
- **Official climate science**: WMO, Met Office, UNEP and Copernicus were already rejected in `legal-health.md`; NOAA and NASA are the only agency Sources.
- **EU energy and climate policy**: no EU agency feed works (EEA 404). Carbon Brief and Dialogue Earth cover some of it.

## Open questions

- *(Resolved)* `docs/topics.md` now defines `science` as "Non-medical, non-climate research", matching the boundary rule that sends medical studies to `health`.
- *(Requirement recorded)* Phys.org's "No AI Training" clause: `docs/adr/0005-source-terms-rule.md` and `PRODUCT.md` now require that the chosen AI provider does not train on or retain prompts. Verify candidate providers against this before enabling scoring.
- Several CAUTION rows rest on terms pages that blocked automated reads (Science News, Knowable, Nautilus). A person reading them in a browser would settle them before launch.
- Accepted for the first test Run with three items to watch: **The Conversation: Science** carries occasional off-topic stories, **Eco-Business** and **Dialogue Earth** syndicate some identical stories (Horizon deduplicates by URL only), and **UK Environment Agency** mixes news with operational notices. Drop or narrow any noisy Source after inspecting the first test Run.

## Horizon config snippet

Merge into `sources.rss` in the Horizon config. Rejected Sources are not included. List profiles must name profiles that exist in Horizon's `profiles/` folder.

```json
{
  "rss": [
    {"name": "NASA news releases", "url": "https://www.nasa.gov/news-release/feed/", "enabled": true, "category": "space", "profile": ["science", "environment"]},
    {"name": "Phys.org", "url": "https://phys.org/rss-feed/", "enabled": true, "category": "research", "profile": ["science", "environment"]},
    {"name": "The Conversation: Science", "url": "https://theconversation.com/global/topics/science-74/articles.atom", "enabled": true, "category": "research", "profile": ["science", "health", "environment"]},
    {"name": "Science News", "url": "https://www.sciencenews.org/feed", "enabled": true, "category": "research", "profile": ["science", "health", "environment"]},
    {"name": "Universe Today", "url": "https://www.universetoday.com/feed/", "enabled": true, "category": "space", "profile": "science"},
    {"name": "Knowable Magazine", "url": "https://knowablemagazine.org/rss", "enabled": true, "category": "research", "profile": ["science", "health", "environment"]},
    {"name": "Eos (AGU)", "url": "https://eos.org/feed", "enabled": true, "category": "earth-science", "profile": ["science", "environment"]},
    {"name": "arXiv astro-ph", "url": "https://export.arxiv.org/api/query?search_query=cat:astro-ph*&sortBy=submittedDate&sortOrder=descending&max_results=50", "enabled": true, "category": "preprints", "profile": "science"},
    {"name": "The Planetary Society", "url": "https://www.planetary.org/rss/articles", "enabled": true, "category": "space", "profile": "science"},
    {"name": "Nautilus", "url": "https://nautil.us/feed/", "enabled": true, "category": "research", "profile": "science"},

    {"name": "Mongabay", "url": "https://news.mongabay.com/feed/", "enabled": true, "category": "conservation", "profile": "environment"},
    {"name": "Mongabay India", "url": "https://india.mongabay.com/feed/", "enabled": true, "category": "conservation", "profile": "environment"},
    {"name": "Yale Environment 360", "url": "https://e360.yale.edu/feed.xml", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "The Conversation: Environment (UK)", "url": "https://theconversation.com/uk/environment/articles.atom", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "Dialogue Earth", "url": "https://dialogue.earth/en/feed/", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "RenewEconomy", "url": "https://reneweconomy.com.au/feed/", "enabled": true, "category": "energy", "profile": "environment"},
    {"name": "pv magazine", "url": "https://www.pv-magazine.com/feed/", "enabled": true, "category": "energy", "profile": "environment"},
    {"name": "DeSmog", "url": "https://www.desmog.com/feed/", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "Eco-Business", "url": "https://www.eco-business.com/feeds/news/", "enabled": true, "category": "climate", "profile": "environment"},
    {"name": "UK DESNZ", "url": "https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=department-for-energy-security-and-net-zero", "enabled": true, "category": "energy", "profile": "environment"},
    {"name": "UK Environment Agency", "url": "https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=environment-agency", "enabled": true, "category": "regulators", "profile": ["environment", "legal-civic"]},
    {"name": "US EIA Today in Energy", "url": "https://www.eia.gov/rss/todayinenergy.xml", "enabled": true, "category": "energy", "profile": ["environment", "business-finance"]}
  ]
}
```
