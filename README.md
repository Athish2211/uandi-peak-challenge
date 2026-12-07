# U&I Peak Challenge & Center Rewards Tracker

A live, game-inspired web app for the **U&I for Every Child** crowdfunding campaign (`Eagles → Sakkath Bengaluru → AMR`), built with React, Vite, Framer Motion, and GitHub Actions.

## Pages (`HashRouter`)

- **Peak Challenge (`#/`)**: Live squad leaderboard, Boss HP summit bar (`₹3,70,000`), Summit Ascent Trail, 8 squad scorecards (`members × ₹8,250`), and independent campaigner spotlight.
- **Center Rewards (`#/rewards`)**: Tracks AMR center reward earnings from **Weekly Challenges only** (excluding Peak % incentive, Rolling Challenges, and Corporate Influencer), with:
  - Locked earnings hero counter (`₹1,500` manual TTD #1) + live provisional weekly earnings.
  - IST challenge timeline (`TTD #1`, `Week 1`–`Week 4`, `TTD #2`) with live countdowns.
  - Weekly Challenge cards with non-stacking tier evaluation, `max(48, fetched)` campaigner denominator, and contributing campaigner breakdown.
  - Unconfirmed challenges (`Target Takeover`, `Top Campaigner`, `The One Where Everybody Wins`) shown separately as *Rules pending confirmation* and excluded from all totals.

## Data Source & Donation Timestamp Findings

Inspecting `https://uandiforeverychild.ketto.org/` and individual campaign pages (e.g. `https://www.ketto.org/fundraiser/...`) in headless Chrome confirmed:
1. Group/campaigner totals load from JSON endpoints (`ketto.org/api/microsite/info`, `ketto.org/api/events/{id}/groups/{parent}`, `msearch.ketto.org/indexes/fundraiser_prod/search`, with automatic fallback to `www.ketto.org/api/campaigns/{id}?with=raised;campaigner&currency=INR` if `msearch` returns `403` on cloud runners).
2. **Per-donation timestamps are NOT publicly available**: Clicking **"View supporters"** on a Ketto fundraiser triggers a phone OTP verification modal (`"Get verified to see the details — phone — Get OTP"`), and the public `/api/campaigns/{id}` and `/api/fundraisers/{tag}/raised` endpoints expose only lifetime aggregate `raised` amounts.
3. Because historical per-donation timestamps cannot be fetched, weekly challenge amounts use **snapshot deltas** (`endTotal - startTotal`, clamped at `0`) plus a manual baseline for `PAGES_LIVE_START`.

## Configuration & Data Files

- `src/config.js`: Squad rosters, `OVERALL_TARGET = 370000`, `PER_PERSON_TARGET = 8250`, `INDIVIDUAL_STAR_TARGET = 10000`, and `REFRESH_INTERVAL_MS` (`30` min).
- `src/rewardsConfig.js`: All IST (`+05:30`) windows, `PAGES_LIVE_START` (default `2026-12-03T00:00:00+05:30`, flagged as an assumption), `CENTER_CAMPAIGNER_COUNT = 48`, challenge rules, `WINDOW_MODES`, and open-question flags.
- `data/manual-awards.json`: Locked manual awards (seeded with `TTD #1` = `₹1,500`). Never recomputed.
- `data/baseline.json`: Template mapping each AMR campaigner to their total raised as of `PAGES_LIVE_START`. **Fill this in manually** (replace `null` with each campaigner's INR total and set `"status": "ready"`) so `Week 1` can compute deltas. Until filled, `Week 1` shows `"Baseline Needed"`.
- `data/history.json`: Timestamped snapshots `{ fetchedAt, campaigners: { name: raised } }` appended by `scripts/fetch-ketto.mjs`.
- `data/snapshots/<windowId>-start.json` & `<windowId>-end.json`: Boundary snapshots taken from the last fetch at or before each window boundary (flagged `"approximate"` in UI if `> 10` minutes from the exact boundary).
- `data/rewards-ledger.json`: Append-only locked challenge results once a window closes. Locked entries are never recomputed.

## Local Setup & Commands

Requires **Node.js 20+**.

```bash
# Install dependencies
npm install

# Run unit tests (rewards engine & fixtures)
npm test

# Fetch live Ketto AMR data, update history/snapshots/ledger
npm run fetch

# Regenerate UTC boundary crons in .github/workflows/boundary-fetch.yml from src/rewardsConfig.js
npm run generate:crons

# Start local dev server
npm run dev

# Build static production bundle into dist/
npm run build
```

## Automated Update Schedule

1. **Main 30-Minute Sync** (`.github/workflows/update-and-deploy.yml`):
   - Runs every 30 minutes (`cron: '*/30 * * * *'`) plus `workflow_dispatch` and `push` to `main`.
   - On scheduled runs, commits `public/data.json` and `data/` **only when campaigner amounts changed or near a window boundary**, avoiding noisy empty commits.
2. **Window Boundary Runs** (`.github/workflows/boundary-fetch.yml`):
   - Runs ~9 minutes before and ~2 minutes after each IST window start/end (converted to UTC).
   - Regenerate anytime after editing `WINDOWS` in `src/rewardsConfig.js` with `npm run generate:crons`.
3. **Optional External Cron for Exact Timing**:
   - GitHub Actions `schedule` runs can be delayed 5–30 minutes under load. For exact-minute triggers, configure a free scheduler like [cron-job.org](https://cron-job.org) to `POST` `https://api.github.com/repos/Athish2211/uandi-peak-challenge/actions/workflows/update-and-deploy.yml/dispatches` with `{"ref":"main"}` and a fine-grained PAT (`Actions: Read & Write`).

## Open Questions (Configurable in `src/rewardsConfig.js`)

1. **Week 1 (Top Campaigner)**: What is the exact reward per milestone (`₹10K`–`₹2L`), and does it evaluate per week or overall?
2. **Target Takeover**: Which week does it apply to, are `"<15 / 15-30 / 30+"` the center's campaigner count or the number of campaigners hitting a target, and is the `12%` paid on top?
3. **The One Where Everybody Wins**: Which window and condition qualify for the `10%` payout?
4. **Week 2 Activation & Bonus**: Should it use `cumulative_from_pages_live` or `window_only`?
5. **Exact `PAGES_LIVE_START`**: Confirm exact IST timestamp (currently assumed `2026-12-03T00:00:00+05:30`).
