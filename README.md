# U&I Peak Challenge Tracker

A live, game-inspired single-page fundraising leaderboard for the **U&I for Every Child** crowdfunding campaign (`Eagles → Sakkath Bengaluru → AMR`), built with React, Vite, Framer Motion, and GitHub Actions.

## Features

- **Boss HP Summit Bar**: Tracks combined progress across all 8 squads toward the `₹3,70,000` AMR target, showing total raised, percentage reached (visually capped at 100%), and remaining amount.
- **Summit Ascent Trail**: Stylized mountain silhouette showing each squad's climbing flag along the ridge from Base Camp (`0%`) to Peak (`100%`).
- **Animated Live Leaderboard Strip**: Ranks teams live by `%` of team target reached, with Gold/Silver/Bronze badges and smooth FLIP reorder animations.
- **8 Squad Scorecards**: Responsive `4 / 2 / 1` grid with unique team colors, mascot emblems, tier badges (`Base Camp`, `Rookie`, `Climber`, `Summiteer`, `Peak Legend`), XP progress bars, confetti celebration on `100%` goal completion, and member lists sorted descending with a `★` milestone badge at `₹10,000+`.
- **Auto-Refresh Every 6 Hours**: GitHub Actions fetches Ketto data every 6 hours (`0 */6 * * *`), commits `public/data.json` when changed, and redeploys GitHub Pages. Open browser tabs also poll `data.json` every 6 hours and display a live `next update in HH:MM` countdown.

## Data Source Discovery (Ketto API / XHR Findings)

Inspecting `https://uandiforeverychild.ketto.org/` in Chrome DevTools revealed that the Ketto microsite is a client-rendered Angular SPA whose data is loaded from **public JSON/XHR endpoints** (no HTML scraping or headless browser required in production):

1. **Microsite Metadata**:  
   `GET https://www.ketto.org/api/microsite/info?with=banner;gallery;avtar;basicinfo;themeInfo;tabs;multilayer&access_url=uandiforeverychild.ketto.org&currency=INR&showError=false`  
   Resolves the microsite `event_id` (`9455690`).
2. **Group Hierarchy Navigation**:  
   `GET https://www.ketto.org/api/events/{eventId}/groups/{parentId}?limit=100&page=1&currency=INR&showError=false`  
   Traverses `0 → Eagles (14541) → Sakkath Bengaluru (14578) → AMR (14580)`.
3. **Campaigner List & Raised Amounts**:  
   `POST https://msearch.ketto.org/indexes/fundraiser_prod/search`  
   Uses Ketto's public search-only Meilisearch key (discovered dynamically from the site's main JS bundle with a built-in fallback) filtered by `event_entity_details_id=9455690` and `tag_id=14580` to fetch every campaigner's `campaigner.full_name`, `title`, `raised.currencies.INR`, and `custom_tag` URL in JSON.

Because all data comes cleanly from JSON endpoints, `scripts/fetch-ketto.mjs` uses native Node `fetch` with a polite `User-Agent` and exponential-backoff retries. If `msearch.ketto.org` returns `403` from a cloud runner IP, the fetcher automatically falls back to `GET https://www.ketto.org/api/campaigns/{id}?with=raised;campaigner&currency=INR` for all tracked campaign IDs. If all fetches fail, `public/data.json` is left untouched so previously fetched data is never wiped.

## Configuration (`src/config.js`)

`src/config.js` is the single source of truth for:
- `OVERALL_TARGET = 370000` (`₹3,70,000`)
- `PER_PERSON_TARGET = 8500` (`team target = members × ₹8,500`)
- `INDIVIDUAL_STAR_TARGET = 10000` (`★` milestone badge)
- `TEAMS`: Display names, colors, mascots, and member lists (`{ name, aliases }`)

### Name Matching Logic

`scripts/fetch-ketto.mjs` matches Ketto campaigner names to the roster in `src/config.js` using:
1. Case-insensitive normalization (trimming, stripping punctuation, collapsing whitespace).
2. Exact full-name and exact token matching (so `"Shreya"` matches `"Shreya Ravikumar"` rather than `"Shreyansh Singh"`).
3. Levenshtein token similarity (threshold `>= 0.78`), tolerant of minor spelling differences (`Ishitha → Ishita`, `Murli → Murali`, `Siddharth → Hc Siddhartha Reddy`, `Dhrithi → Dhriti Ganeshan`).
4. Global 1-to-1 greedy assignment so two similar roster names (`Dhrithi` and `Dhruthi`) never collide on the same Ketto record.
5. Optional `aliases` array per member in `src/config.js` for nicknames or completely different display names. Any unmatched roster names are logged to the console and defaulted to `₹0`.

## Local Setup & Commands

Requires **Node.js 20+**.

```bash
# Install dependencies
npm install

# Fetch live data from Ketto AMR into public/data.json
npm run fetch

# Start local dev server
npm run dev

# Build static production bundle into dist/
npm run build
```

## Automated Updates & Deployment (GitHub Actions)

`.github/workflows/update-and-deploy.yml` runs on:
- `schedule`: `17 */6 * * *` (every 6 hours at `:17` past the hour UTC — `00:17`, `06:17`, `12:17`, `18:17` UTC — avoiding GitHub Actions `:00` top-of-hour queue congestion/skips)
- `workflow_dispatch`: manual trigger from the GitHub Actions tab
- `push` to `main`

On scheduled/manual runs, the workflow runs `node scripts/fetch-ketto.mjs`, commits `public/data.json` back to `main` if any values changed, builds the Vite bundle (`base: '/uandi-peak-challenge/'`), and deploys to GitHub Pages.
