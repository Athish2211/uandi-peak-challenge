import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KETTO_ACCESS_URL,
  KETTO_GROUP_PATH,
  KETTO_ROOT_URL,
  SOLO_CAMPAIGNERS,
  TEAMS,
} from '../src/config.js';
import { WINDOWS } from '../src/rewardsConfig.js';
import {
  extractAllCampaignerTotals,
  findBoundarySnapshot,
  lockClosedWindows,
} from '../src/lib/rewards.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '../public/data.json');
const DATA_DIR = path.resolve(__dirname, '../data');
const HISTORY_PATH = path.join(DATA_DIR, 'history.json');
const SNAPSHOTS_DIR = path.join(DATA_DIR, 'snapshots');
const LEDGER_PATH = path.join(DATA_DIR, 'rewards-ledger.json');
const BASELINE_PATH = path.join(DATA_DIR, 'baseline.json');
const MANUAL_AWARDS_PATH = path.join(DATA_DIR, 'manual-awards.json');

const USER_AGENT =
  'UAndIPeakChallengeTracker/1.0 (+https://github.com/Athish2211/uandi-peak-challenge)';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Fallback public search-only Meilisearch config extracted from uandiforeverychild.ketto.org
const FALLBACK_MSEARCH = {
  host: 'https://msearch.ketto.org',
  index: 'fundraiser_prod',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZWFyY2hSdWxlcyI6eyJwcm9kX2Rpc2Vhc2VzIjp7fSwicHJvZF9ob3NwaXRhbHMiOnt9LCJmdW5kcmFpc2VyX3Byb2QiOnsiZmlsdGVyIjoicGFyZW50X2NhdXNlX2lkICE9IDE0OSJ9fSwiYXBpS2V5VWlkIjoiMjk0YjYzMTAtZjdiNC00MDdiLTg2MWYtMGQ0MTJmMzdkZjc4IiwiaWF0IjoxNjc2ODg3NzkzfQ.CXJdTbdG2JMQPQYnCuXsrv0oFlOjDs8hO3w0Rep4lUE',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, options = {}, maxAttempts = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/plain, */*',
          ...(options.headers || {}),
        },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const err = new Error(`HTTP ${res.status} for ${url}: ${text.slice(0, 200)}`);
        err.status = res.status;
        throw err;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (err.status === 403 || err.status === 404) {
        break;
      }
      if (attempt < maxAttempts) {
        const delayMs = 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 400);
        console.warn(`[retry ${attempt}/${maxAttempts}] ${err.message} — waiting ${delayMs}ms`);
        await sleep(delayMs);
      }
    }
  }
  throw lastErr;
}

async function fetchJson(url, options = {}) {
  const res = await fetchWithRetry(url, options);
  return res.json();
}

async function discoverMeilisearchConfig() {
  try {
    const html = await (await fetchWithRetry(KETTO_ROOT_URL)).text();
    const mainMatch = html.match(/src="(main\.[a-f0-9]+\.js)"/i);
    if (!mainMatch) return FALLBACK_MSEARCH;

    const mainJsUrl = new URL(mainMatch[1], KETTO_ROOT_URL).toString();
    const mainJs = await (await fetchWithRetry(mainJsUrl)).text();
    const msMatch = mainJs.match(
      /meilisearch:\s*\{[^}]*host:\s*"([^"]+)"[^}]*key:\s*"([^"]+)"[^}]*index:\s*"([^"]+)"/
    );
    if (!msMatch) return FALLBACK_MSEARCH;

    return { host: msMatch[1], key: msMatch[2], index: msMatch[3] };
  } catch (err) {
    console.warn(`Could not dynamically read Meilisearch config (${err.message}); using fallback.`);
    return FALLBACK_MSEARCH;
  }
}

async function resolveGroupId(eventId, pathNames) {
  let parentId = 0;
  let currentGroup = null;

  for (const targetName of pathNames) {
    let page = 1;
    let found = null;

    while (!found) {
      const url = `https://www.ketto.org/api/events/${eventId}/groups/${parentId}?limit=100&page=${page}&currency=INR&showError=false`;
      const json = await fetchJson(url);
      const items = json?.data?.data || [];
      const lastPage = json?.data?.last_page || 1;

      found = items.find(
        (g) => normalizeName(g.name) === normalizeName(targetName)
      );
      if (found || page >= lastPage) break;
      page += 1;
    }

    if (!found) {
      throw new Error(`Could not find Ketto group "${targetName}" under parent ${parentId}`);
    }
    currentGroup = found;
    parentId = found.id;
  }

  return currentGroup;
}

function normalizeHit(hit) {
  const title = (hit.title || '').trim();
  const withMatch = title.match(/\bwith\s+(.+)$/i);
  const titlePerson = withMatch ? withMatch[1].trim() : '';
  const fullName = (hit.campaigner?.full_name || titlePerson || title).trim();
  const rawInr = hit.raised?.currencies?.INR ?? Number(hit.raised?.raised ?? 0);
  const raised = Math.round(Number(rawInr) || 0);
  const url = hit.custom_tag
    ? `https://www.ketto.org/fundraiser/${hit.custom_tag}`
    : KETTO_ROOT_URL;

  return {
    id: hit.id,
    name: fullName,
    altNames: [...new Set([fullName, titlePerson].filter(Boolean))],
    raised,
    url,
  };
}

async function fetchAmrViaMeilisearch(eventId, groupId, msearch) {
  if (process.env.SIMULATE_MSEARCH_403 === '1') {
    const err = new Error('Simulated HTTP 403 for Meilisearch');
    err.status = 403;
    throw err;
  }

  const allHits = [];
  const limit = 100;
  let offset = 0;

  while (true) {
    const body = JSON.stringify({
      q: '',
      limit,
      offset,
      filter: [`event_entity_details_id=${eventId}`, `tag_id=${groupId}`],
      sort: ['raised.currencies.INR:desc'],
    });

    let res;
    try {
      res = await fetchJson(`${msearch.host}/indexes/${msearch.index}/search`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${msearch.key}`,
          'Content-Type': 'application/json',
          'User-Agent': BROWSER_UA,
          Origin: KETTO_ROOT_URL.replace(/\/$/, ''),
          Referer: KETTO_ROOT_URL,
        },
        body,
      });
    } catch (err) {
      // Retry once without Origin/Referer in case WAF dislikes cross-origin headers
      if (err.status === 403) {
        res = await fetchJson(`${msearch.host}/indexes/${msearch.index}/search`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${msearch.key}`,
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENT,
          },
          body,
        });
      } else {
        throw err;
      }
    }

    const hits = res?.hits || [];
    allHits.push(...hits);
    const total = res?.estimatedTotalHits ?? hits.length;
    if (hits.length < limit || allHits.length >= total) break;
    offset += limit;
  }

  return allHits.map(normalizeHit);
}

async function loadExistingCampaignIds() {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const prev = JSON.parse(raw);
    const allEntries = [
      ...(prev.campaigners || []),
      ...(prev.soloCampaigners || []),
      ...(prev.unmatched || []),
    ];
    const ids = new Set();
    for (const entry of allEntries) {
      if (entry.id) {
        ids.add(Number(entry.id));
      } else if (entry.url) {
        const m = entry.url.match(/-(\d+)$/);
        if (m) ids.add(Number(m[1]));
        else if (entry.url.includes('be-a-part-of-our-village')) ids.add(1194262);
      }
    }
    return [...ids].filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchAmrViaCampaignsApiFallback() {
  const ids = await loadExistingCampaignIds();
  if (ids.length === 0) {
    throw new Error('No existing campaign IDs available for www.ketto.org/api/campaigns fallback');
  }

  console.log(`Falling back to www.ketto.org/api/campaigns/{id} for ${ids.length} known AMR campaigns...`);
  const results = [];
  const batchSize = 5;

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const settled = await Promise.all(
      batch.map(async (id) => {
        const json = await fetchJson(
          `https://www.ketto.org/api/campaigns/${id}?with=raised;campaigner&currency=INR`
        );
        if (!json?.data?.id) {
          throw new Error(`Invalid campaign response for ID ${id}`);
        }
        return normalizeHit(json.data);
      })
    );
    results.push(...settled);
    if (i + batchSize < ids.length) {
      await sleep(150);
    }
  }

  return results;
}

function normalizeName(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Score how well a roster name (or alias) matches a Ketto campaigner's name(s).
 * Returns a score in [0, 1]. Scores below 0.78 are treated as non-matches.
 */
function scoreCandidate(rosterQuery, kettoName) {
  const qNorm = normalizeName(rosterQuery);
  const kNorm = normalizeName(kettoName);
  if (!qNorm || !kNorm) return 0;

  if (qNorm === kNorm) return 1.0;

  const qTokens = qNorm.split(' ');
  const kTokens = kNorm.split(' ');

  // Multi-token query: compare full string + token overlap
  if (qTokens.length > 1) {
    const fullSim = similarity(qNorm, kNorm);
    const tokenHits = qTokens.filter((qt) =>
      kTokens.some((kt) => similarity(qt, kt) >= 0.85)
    ).length;
    const overlap = tokenHits / qTokens.length;
    return Math.max(fullSim, overlap * 0.94);
  }

  // Single-token roster name (e.g. "Darshan", "Ishitha", "Murli", "Siddharth")
  const q = qTokens[0];

  // Exact token match (prefer first-name position slightly over middle/last)
  const exactIdx = kTokens.indexOf(q);
  if (exactIdx === 0) return 0.97;
  if (exactIdx > 0) return 0.93;

  // Fuzzy token match (tolerant of spelling differences like Ishitha/Ishita, Murli/Murali)
  let bestTokenScore = 0;
  for (let i = 0; i < kTokens.length; i++) {
    const kt = kTokens[i];
    if (kt.length < 3) continue; // ignore single-letter initials like "R" or "V"
    const sim = similarity(q, kt);
    const posBonus = i === 0 ? 0.015 : 0;
    bestTokenScore = Math.max(bestTokenScore, sim + posBonus);
  }

  return bestTokenScore;
}

function matchRosterToKetto(rosterMembers, kettoCampaigners) {
  const MATCH_THRESHOLD = 0.78;
  const candidates = [];

  for (let rIdx = 0; rIdx < rosterMembers.length; rIdx++) {
    const member = rosterMembers[rIdx];
    const queries = [member.name, ...(member.aliases || [])];

    for (let kIdx = 0; kIdx < kettoCampaigners.length; kIdx++) {
      const kc = kettoCampaigners[kIdx];
      let bestScore = 0;
      for (const q of queries) {
        const isAlias = q !== member.name;
        for (const alt of kc.altNames) {
          let s = scoreCandidate(q, alt);
          if (isAlias && s >= MATCH_THRESHOLD) {
            s = Math.min(1, s + 0.02);
          }
          if (s > bestScore) bestScore = s;
        }
      }
      if (bestScore >= MATCH_THRESHOLD) {
        candidates.push({ rIdx, kIdx, score: bestScore });
      }
    }
  }

  // Global greedy 1-to-1 assignment (highest score first, tie-break by higher raised amount)
  candidates.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-6) return b.score - a.score;
    return kettoCampaigners[b.kIdx].raised - kettoCampaigners[a.kIdx].raised;
  });

  const matchedRoster = new Map();
  const usedKetto = new Set();

  for (const c of candidates) {
    if (matchedRoster.has(c.rIdx) || usedKetto.has(c.kIdx)) continue;
    matchedRoster.set(c.rIdx, { kc: kettoCampaigners[c.kIdx], score: c.score });
    usedKetto.add(c.kIdx);
  }

  const campaigners = [];
  const unmatchedRoster = [];

  for (let rIdx = 0; rIdx < rosterMembers.length; rIdx++) {
    const member = rosterMembers[rIdx];
    const match = matchedRoster.get(rIdx);
    if (match) {
      campaigners.push({
        id: match.kc.id,
        name: member.name,
        raised: match.kc.raised,
        kettoName: match.kc.name,
        url: match.kc.url,
        matchScore: Number(match.score.toFixed(3)),
      });
    } else {
      unmatchedRoster.push(member.name);
      campaigners.push({
        name: member.name,
        raised: 0,
      });
    }
  }

  const unmatched = kettoCampaigners
    .filter((_, kIdx) => !usedKetto.has(kIdx))
    .map((kc) => ({
      id: kc.id,
      name: kc.name,
      raised: kc.raised,
      url: kc.url,
    }));

  return { campaigners, unmatched, unmatchedRoster };
}

async function main() {
  console.log('Fetching U&I Ketto microsite metadata...');
  const infoUrl = `https://www.ketto.org/api/microsite/info?with=banner;gallery;avtar;basicinfo;themeInfo;tabs;multilayer&access_url=${KETTO_ACCESS_URL}&currency=INR&showError=false`;
  const info = await fetchJson(infoUrl);
  const eventId = info?.data?.entity?.id;
  if (!eventId) {
    throw new Error('Could not resolve microsite event_id from Ketto info API');
  }
  console.log(`Resolved event_id=${eventId}`);

  const amrGroup = await resolveGroupId(eventId, KETTO_GROUP_PATH);
  console.log(
    `Resolved group "${amrGroup.name}" (id=${amrGroup.id}, campaigns=${amrGroup.campaign_count}, group_raised=₹${amrGroup.raised_amount})`
  );

  let kettoCampaigners;
  let sourceUsed = 'meilisearch';
  try {
    const msearch = await discoverMeilisearchConfig();
    kettoCampaigners = await fetchAmrViaMeilisearch(eventId, amrGroup.id, msearch);
  } catch (err) {
    console.warn(`Meilisearch fetch failed (${err.message}). Switching to www.ketto.org/api/campaigns fallback...`);
    sourceUsed = 'campaigns-api-fallback';
    kettoCampaigners = await fetchAmrViaCampaignsApiFallback();
  }

  console.log(`Fetched ${kettoCampaigners.length} campaigners from Ketto AMR via ${sourceUsed}.`);

  if (kettoCampaigners.length === 0) {
    throw new Error('Ketto returned 0 campaigners for AMR; aborting to preserve existing data.json');
  }

  const rosterMembers = TEAMS.flatMap((t) =>
    t.members.map((m) => ({ ...m, kind: 'team', teamNumber: t.number, teamName: t.name }))
  );
  const soloMembers = SOLO_CAMPAIGNERS.map((s) => ({ ...s, kind: 'solo' }));
  const allTracked = [...rosterMembers, ...soloMembers];

  const { campaigners: allMatched, unmatched, unmatchedRoster } = matchRosterToKetto(
    allTracked,
    kettoCampaigners
  );

  const campaigners = allMatched.slice(0, rosterMembers.length);
  const soloCampaigners = allMatched.slice(rosterMembers.length);

  console.log('\n=== Matched Roster Members ===');
  for (const c of [...campaigners, ...soloCampaigners]) {
    if (c.kettoName) {
      console.log(
        `  [OK] ${c.name.padEnd(14)} -> ${c.kettoName.padEnd(26)} ₹${c.raised.toLocaleString('en-IN')} (score ${c.matchScore})`
      );
    }
  }

  console.log(`\n=== Unmatched Tracked Names (${unmatchedRoster.length}) ===`);
  if (unmatchedRoster.length === 0) {
    console.log('  None! All tracked members matched.');
  } else {
    for (const name of unmatchedRoster) {
      console.warn(`  [UNMATCHED ROSTER] ${name} (defaulted to ₹0 — add alias in src/config.js if listed under another name)`);
    }
  }

  console.log(`\n=== Unmatched Ketto AMR Campaigners (${unmatched.length}) ===`);
  for (const u of unmatched) {
    console.log(`  [KETTO ONLY] ${u.name.padEnd(26)} ₹${u.raised.toLocaleString('en-IN')}`);
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    groupRaised: Math.round(Number(amrGroup.raised_amount) || 0),
    campaigners,
    soloCampaigners,
    unmatched,
  };

  // Read previous state to detect semantic changes (amounts, groupRaised, or new boundary/ledger writes)
  const prevRaw = await fs.readFile(DATA_PATH, 'utf8').catch(() => null);
  const prevPayload = prevRaw ? JSON.parse(prevRaw) : null;
  const currentTotalsMap = extractAllCampaignerTotals(payload);
  const prevTotalsMap = extractAllCampaignerTotals(prevPayload);
  const amountsChanged =
    !prevPayload ||
    prevPayload.groupRaised !== payload.groupRaised ||
    JSON.stringify(currentTotalsMap) !== JSON.stringify(prevTotalsMap);

  const nowMs = Date.now();
  const nearBoundary = WINDOWS.some((w) => {
    const startMs = Date.parse(w.measureStart);
    const endMs = Date.parse(w.measureEnd);
    return (
      Math.abs(nowMs - startMs) <= 35 * 60 * 1000 ||
      Math.abs(nowMs - endMs) <= 35 * 60 * 1000
    );
  });

  // Update history, boundary snapshots, and rewards ledger
  await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
  const history = await fs
    .readFile(HISTORY_PATH, 'utf8')
    .then((t) => JSON.parse(t))
    .catch(() => ({ snapshots: [] }));
  const baseline = await fs
    .readFile(BASELINE_PATH, 'utf8')
    .then((t) => JSON.parse(t))
    .catch(() => null);
  const manualAwards = await fs
    .readFile(MANUAL_AWARDS_PATH, 'utf8')
    .then((t) => JSON.parse(t))
    .catch(() => ({ awards: [] }));
  const ledger = await fs
    .readFile(LEDGER_PATH, 'utf8')
    .then((t) => JSON.parse(t))
    .catch(() => ({ entries: [] }));

  const nextSnapshots = [...(history.snapshots || [])];
  const snapshotRecord = {
    fetchedAt: payload.updatedAt,
    campaigners: currentTotalsMap,
  };

  const skipUnchanged =
    process.env.SKIP_IF_UNCHANGED === '1' &&
    !amountsChanged &&
    !nearBoundary &&
    nextSnapshots.length > 0;

  if (skipUnchanged) {
    console.log('\nNo campaigner amount changes and not near a window boundary; skipping file writes to avoid noisy commits.');
    return;
  }

  nextSnapshots.push(snapshotRecord);
  const nextHistory = { snapshots: nextSnapshots };

  // Save named boundary snapshots <windowId>-start.json and <windowId>-end.json
  const boundarySnapshots = {};
  for (const w of WINDOWS) {
    if (w.manualAwardOnly) continue;
    boundarySnapshots[w.id] = {};
    if (nowMs >= Date.parse(w.measureStart)) {
      const startSnap = findBoundarySnapshot(nextSnapshots, w.measureStart);
      if (startSnap) {
        boundarySnapshots[w.id].start = startSnap;
        const p = path.join(SNAPSHOTS_DIR, `${w.id}-start.json`);
        await writeAtomicJson(p, { windowId: w.id, boundary: 'start', targetTime: w.measureStart, ...startSnap });
      }
    }
    if (nowMs >= Date.parse(w.measureEnd)) {
      const endSnap = findBoundarySnapshot(nextSnapshots, w.measureEnd);
      if (endSnap) {
        boundarySnapshots[w.id].end = endSnap;
        const p = path.join(SNAPSHOTS_DIR, `${w.id}-end.json`);
        await writeAtomicJson(p, { windowId: w.id, boundary: 'end', targetTime: w.measureEnd, ...endSnap });
      }
    }
  }

  // Lock any newly closed windows into append-only data/rewards-ledger.json
  const { ledger: updatedLedger, newlyLocked } = lockClosedWindows({
    now: new Date(nowMs),
    currentData: payload,
    history: nextHistory,
    baseline,
    manualAwards,
    ledger,
    boundarySnapshots,
  });

  if (newlyLocked.length > 0) {
    console.log(`\nLocked ${newlyLocked.length} newly completed challenge(s) into data/rewards-ledger.json.`);
  }

  await writeAtomicJson(DATA_PATH, payload);
  await writeAtomicJson(HISTORY_PATH, nextHistory);
  await writeAtomicJson(LEDGER_PATH, updatedLedger);

  const matchedTotal = campaigners.reduce((sum, c) => sum + c.raised, 0);
  const soloTotal = soloCampaigners.reduce((sum, c) => sum + c.raised, 0);
  console.log(`\nSaved ${DATA_PATH}, ${HISTORY_PATH}, and ${LEDGER_PATH}`);
  console.log(`Matched Squads Total: ₹${matchedTotal.toLocaleString('en-IN')} | Solo: ₹${soloTotal.toLocaleString('en-IN')} | AMR Total: ₹${payload.groupRaised.toLocaleString('en-IN')}`);
}

async function writeAtomicJson(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  await fs.rename(tmpPath, filePath);
}

main().catch((err) => {
  console.error('\n[FETCH FAILED] Keeping previous public/data.json intact.');
  console.error(err);
  process.exit(1);
});
