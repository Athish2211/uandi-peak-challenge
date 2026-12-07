import {
  CENTER_CAMPAIGNER_COUNT,
  CHALLENGES,
  IST_TIMEZONE,
  PAGES_LIVE_START,
  TARGET_TAKEOVER_CONFIG,
  WINDOWS,
} from '../rewardsConfig.js';

/**
 * Normalize a Ketto or roster campaigner name for consistent map lookups.
 */
export function normalizeCampaignerKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Determine window status ('completed' | 'live' | 'upcoming') from current time.
 */
export function getWindowStatus(windowDef, nowMs) {
  const startMs = Date.parse(windowDef.activeStart);
  const endMs = Date.parse(windowDef.activeEnd);
  if (nowMs > endMs) return 'completed';
  if (nowMs < startMs) return 'upcoming';
  return 'live';
}

/**
 * Denominator for "% of campaigners": max(CENTER_CAMPAIGNER_COUNT, fetchedCount).
 */
export function getCampaignerDenominator(
  fetchedCount,
  minCenterCount = CENTER_CAMPAIGNER_COUNT
) {
  return Math.max(minCenterCount, Number(fetchedCount) || 0);
}

/**
 * Non-stacking tier selection for per-campaigner challenges (e.g. TTD).
 * Returns the highest tier reached or null.
 */
export function selectHighestTier(tiers, amount) {
  const sorted = [...(tiers || [])].sort((a, b) => b.reward - a.reward || b.minAmount - a.minAmount);
  for (const tier of sorted) {
    if (amount >= tier.minAmount) {
      return tier;
    }
  }
  return null;
}

/**
 * Non-stacking tier selection for center-wide Activation & Bonus (% of campaigners past minAmount).
 * Returns { achievedTier, nextTier, tierStats, denominator }.
 */
export function selectActivationTier(tiers, amounts, denominator) {
  const safeDenom = Math.max(1, denominator || 1);
  const sortedByRewardDesc = [...(tiers || [])].sort((a, b) => b.reward - a.reward);

  const tierStats = sortedByRewardDesc.map((tier) => {
    const count = amounts.filter((amt) => amt >= tier.minAmount).length;
    const pct = (count / safeDenom) * 100;
    const met = pct >= tier.minPct;
    return {
      ...tier,
      count,
      pct,
      met,
    };
  });

  const achievedTier = tierStats.find((t) => t.met) || null;

  // Pick the lowest-reward unmet tier above achievedTier as the immediate next goal
  const achievedReward = achievedTier ? achievedTier.reward : 0;
  const unmetAbove = tierStats
    .filter((t) => !t.met && t.reward > achievedReward)
    .sort((a, b) => a.reward - b.reward);
  const nextTier = unmetAbove[0] || null;

  return {
    achievedTier,
    nextTier,
    tierStats,
    denominator: safeDenom,
  };
}

/**
 * Compute per-campaigner raised amount within a window = end - start, clamped at 0.
 * Logs/records negative deltas (e.g. refunds/corrections).
 */
export function computeWindowDeltas({ startTotals = {}, endTotals = {}, onNegative }) {
  const startByKey = new Map();
  for (const [name, val] of Object.entries(startTotals)) {
    if (typeof val === 'number' && !Number.isNaN(val)) {
      startByKey.set(normalizeCampaignerKey(name), val);
    }
  }

  const deltas = {};
  const negativeWarnings = [];
  let totalRaisedInWindow = 0;

  for (const [name, endValRaw] of Object.entries(endTotals)) {
    const endVal = Number(endValRaw) || 0;
    const startVal = startByKey.get(normalizeCampaignerKey(name)) ?? 0;
    const rawDelta = endVal - startVal;
    if (rawDelta < 0) {
      const warning = { name, start: startVal, end: endVal, rawDelta };
      negativeWarnings.push(warning);
      if (typeof onNegative === 'function') onNegative(warning);
    }
    const clamped = Math.max(0, rawDelta);
    deltas[name] = clamped;
    totalRaisedInWindow += clamped;
  }

  return {
    deltas,
    totalRaisedInWindow,
    negativeWarnings,
  };
}

/**
 * Check whether data/baseline.json has been manually populated.
 */
export function isBaselineValid(baseline) {
  if (!baseline || baseline.status === 'template') return false;
  const values = Object.values(baseline.campaigners || {});
  return values.some((v) => typeof v === 'number' && !Number.isNaN(v));
}

/**
 * Build a map of { [name]: raised } from public/data.json (all AMR campaigners).
 */
export function extractAllCampaignerTotals(dataJson) {
  const map = {};
  if (!dataJson) return map;

  const entries = [
    ...(dataJson.campaigners || []),
    ...(dataJson.soloCampaigners || []),
    ...(dataJson.unmatched || []),
  ];

  for (const entry of entries) {
    // Skip unmatched roster placeholders with no Ketto page unless they have > 0
    const displayName = entry.kettoName || entry.name;
    if (!displayName) continue;
    const raised = Math.max(0, Math.round(Number(entry.raised) || 0));
    if (entry.kettoName || entry.url || entry.id || raised > 0) {
      map[displayName] = raised;
    }
  }
  return map;
}

/**
 * Find the last snapshot in history at or before boundaryIso.
 * Also reports distance in minutes from the exact boundary and nearest snapshot if none <= boundary.
 */
export function findBoundarySnapshot(snapshots, boundaryIso) {
  const boundaryMs = Date.parse(boundaryIso);
  if (!snapshots || snapshots.length === 0 || Number.isNaN(boundaryMs)) {
    return null;
  }

  const sorted = [...snapshots]
    .filter((s) => s?.fetchedAt && !Number.isNaN(Date.parse(s.fetchedAt)))
    .sort((a, b) => Date.parse(a.fetchedAt) - Date.parse(b.fetchedAt));

  let lastAtOrBefore = null;
  for (const snap of sorted) {
    if (Date.parse(snap.fetchedAt) <= boundaryMs) {
      lastAtOrBefore = snap;
    } else {
      break;
    }
  }

  if (!lastAtOrBefore) return null;

  const snapMs = Date.parse(lastAtOrBefore.fetchedAt);
  const distanceMinutes = Math.abs(boundaryMs - snapMs) / 60000;
  return {
    fetchedAt: lastAtOrBefore.fetchedAt,
    campaigners: lastAtOrBefore.campaigners || {},
    distanceMinutes: Number(distanceMinutes.toFixed(1)),
    isApproximate: distanceMinutes > 10,
  };
}

/**
 * Format an ISO timestamp in IST (Asia/Kolkata).
 */
export function formatIST(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }) + ' IST';
}

function resolveWindowStartTotals({ windowDef, baseline, boundarySnapshots, historySnapshots }) {
  // Check explicit boundary snapshot first
  const explicitStart = boundarySnapshots?.[windowDef.id]?.start;
  if (explicitStart?.campaigners) {
    return { source: 'snapshot', snapshot: explicitStart, totals: explicitStart.campaigners };
  }

  // Check history at or before measureStart
  const histStart = findBoundarySnapshot(historySnapshots, windowDef.measureStart);
  if (histStart) {
    return { source: 'history', snapshot: histStart, totals: histStart.campaigners };
  }

  // Cumulative from PAGES_LIVE_START or Week 1 uses manual baseline.json if valid
  const usesPagesLive =
    windowDef.requiresBaseline ||
    windowDef.measureStart === PAGES_LIVE_START ||
    windowDef.mode === 'cumulative_from_pages_live';

  if (usesPagesLive && isBaselineValid(baseline)) {
    const cleanBaseline = {};
    for (const [k, v] of Object.entries(baseline.campaigners || {})) {
      if (typeof v === 'number' && !Number.isNaN(v)) {
        cleanBaseline[k] = v;
      }
    }
    return {
      source: 'baseline',
      snapshot: {
        fetchedAt: baseline.asOf || PAGES_LIVE_START,
        distanceMinutes: 0,
        isApproximate: false,
      },
      totals: cleanBaseline,
    };
  }

  return null;
}

function resolveWindowEndTotals({ windowDef, status, currentTotals, boundarySnapshots, historySnapshots }) {
  if (status === 'live') {
    return {
      source: 'live',
      snapshot: null,
      totals: currentTotals,
    };
  }
  if (status === 'completed') {
    const explicitEnd = boundarySnapshots?.[windowDef.id]?.end;
    if (explicitEnd?.campaigners) {
      return { source: 'snapshot', snapshot: explicitEnd, totals: explicitEnd.campaigners };
    }
    const histEnd = findBoundarySnapshot(historySnapshots, windowDef.measureEnd);
    if (histEnd) {
      return { source: 'history', snapshot: histEnd, totals: histEnd.campaigners };
    }
  }
  return null;
}

function evaluateConfirmedChallenge({ challenge, deltas, totalRaisedInWindow, denominator }) {
  const entries = Object.entries(deltas).map(([name, amount]) => ({ name, amount }));

  if (challenge.type === 'per_campaigner_tier') {
    const contributors = entries
      .map((e) => {
        const tier = selectHighestTier(challenge.tiers, e.amount);
        return {
          name: e.name,
          amount: e.amount,
          tier,
          reward: tier ? tier.reward : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

    const amount = contributors.reduce((sum, c) => sum + c.reward, 0);
    const qualifiedCount = contributors.filter((c) => c.reward > 0).length;
    const minTier = [...challenge.tiers].sort((a, b) => a.minAmount - b.minAmount)[0];

    return {
      amount,
      summaryText: `${qualifiedCount} campaigner${qualifiedCount === 1 ? '' : 's'} qualified (total raised in window: ₹${totalRaisedInWindow.toLocaleString('en-IN')})`,
      progressText: minTier
        ? `${qualifiedCount} of ${denominator} campaigners at ₹${minTier.minAmount.toLocaleString('en-IN')}+`
        : '',
      progressPct: Math.min(100, (qualifiedCount / Math.max(1, denominator)) * 100),
      contributors,
      inputs: {
        denominator,
        qualifiedCount,
        totalRaisedInWindow,
      },
    };
  }

  if (challenge.type === 'activation_pct_tier') {
    const amounts = entries.map((e) => e.amount);
    const { achievedTier, nextTier, tierStats } = selectActivationTier(
      challenge.tiers,
      amounts,
      denominator
    );

    const focusTier = nextTier || achievedTier || tierStats[tierStats.length - 1];
    const progressText = focusTier
      ? `${focusTier.pct.toFixed(1)}% (${focusTier.count}/${denominator}) past ₹${focusTier.minAmount.toLocaleString('en-IN')}, need ${focusTier.minPct}% → ₹${focusTier.reward.toLocaleString('en-IN')}`
      : '';

    const contributors = entries
      .map((e) => {
        // Show highest activation threshold crossed individually
        const crossed = [...tierStats]
          .sort((a, b) => b.minAmount - a.minAmount)
          .find((t) => e.amount >= t.minAmount);
        return {
          name: e.name,
          amount: e.amount,
          tier: crossed ? { label: `Past ₹${crossed.minAmount.toLocaleString('en-IN')}` } : null,
          reward: 0,
        };
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

    return {
      amount: achievedTier ? achievedTier.reward : 0,
      achievedTier,
      nextTier,
      tierStats,
      summaryText: achievedTier
        ? `Achieved: ${achievedTier.label} → ₹${achievedTier.reward.toLocaleString('en-IN')}`
        : 'No activation tier reached yet',
      progressText,
      progressPct: focusTier
        ? Math.min(100, (focusTier.pct / Math.max(1, focusTier.minPct)) * 100)
        : 0,
      contributors,
      inputs: {
        denominator,
        achievedTier: achievedTier?.label || null,
        totalRaisedInWindow,
      },
    };
  }

  return {
    amount: 0,
    summaryText: '',
    progressText: '',
    progressPct: 0,
    contributors: [],
    inputs: {},
  };
}

function evaluateUnconfirmedPotential({ challenge, deltas, totalRaisedInWindow, denominator }) {
  if (challenge.type === 'target_takeover') {
    const amounts = Object.values(deltas || {});
    const count =
      TARGET_TAKEOVER_CONFIG.countMeaning === 'center_campaigner_count'
        ? denominator
        : amounts.filter((a) => a >= TARGET_TAKEOVER_CONFIG.campaignerTargetAmount).length;

    const tier = [...TARGET_TAKEOVER_CONFIG.tiers]
      .sort((a, b) => b.minCount - a.minCount)
      .find((t) => count >= t.minCount);
    const base = tier ? tier.reward : 0;
    const bonus12 = TARGET_TAKEOVER_CONFIG.include12PercentOnTop
      ? Math.round(totalRaisedInWindow * 0.12)
      : 0;
    return {
      amount: base + bonus12,
      detail: `Under provisional interpretation (${count} qualifying, base ₹${base.toLocaleString('en-IN')} + 12% of ₹${totalRaisedInWindow.toLocaleString('en-IN')})`,
    };
  }

  if (challenge.type === 'everybody_wins') {
    return {
      amount: Math.round(totalRaisedInWindow * 0.1),
      detail: `10% of ₹${totalRaisedInWindow.toLocaleString('en-IN')} raised in window`,
    };
  }

  return {
    amount: null,
    detail: 'Reward mapping pending confirmation',
  };
}

/**
 * Master pure evaluation function for the Center Rewards page.
 */
export function evaluateRewards({
  now = new Date(),
  windows = WINDOWS,
  challenges = CHALLENGES,
  currentData = null,
  history = null,
  baseline = null,
  manualAwards = null,
  ledger = null,
  boundarySnapshots = null,
  onNegative = null,
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  const currentTotals = extractAllCampaignerTotals(currentData);
  const fetchedCount = Object.keys(currentTotals).length;
  const denominator = getCampaignerDenominator(fetchedCount);
  const historySnapshots = history?.snapshots || [];

  const manualByChallenge = new Map();
  for (const a of manualAwards?.awards || []) {
    manualByChallenge.set(a.challengeId, a);
  }

  const lockedByChallenge = new Map();
  for (const e of ledger?.entries || []) {
    if (e.status === 'locked') {
      lockedByChallenge.set(e.challengeId, e);
    }
  }

  const windowResults = windows.map((w) => {
    const status = getWindowStatus(w, nowMs);
    const startRes = resolveWindowStartTotals({
      windowDef: w,
      baseline,
      boundarySnapshots,
      historySnapshots,
    });
    const endRes = resolveWindowEndTotals({
      windowDef: w,
      status,
      currentTotals,
      boundarySnapshots,
      historySnapshots,
    });

    const missingBaseline =
      !w.manualAwardOnly && (status === 'live' || status === 'completed') && !startRes;
    const missingEndSnapshot = !w.manualAwardOnly && status === 'completed' && !endRes;

    let deltaResult = null;
    if (!w.manualAwardOnly && startRes && endRes) {
      deltaResult = computeWindowDeltas({
        startTotals: startRes.totals,
        endTotals: endRes.totals,
        onNegative,
      });
    }

    return {
      ...w,
      status,
      startRes,
      endRes,
      missingBaseline,
      missingEndSnapshot,
      deltaResult,
    };
  });

  const windowById = new Map(windowResults.map((w) => [w.id, w]));

  const challengeResults = challenges.map((ch) => {
    const win = windowById.get(ch.windowId);

    if (!ch.confirmed) {
      const potential =
        win?.deltaResult
          ? evaluateUnconfirmedPotential({
              challenge: ch,
              deltas: win.deltaResult.deltas,
              totalRaisedInWindow: win.deltaResult.totalRaisedInWindow,
              denominator,
            })
          : { amount: null, detail: 'Waiting for baseline / window data' };

      return {
        ...ch,
        window: win,
        status: 'unconfirmed',
        amount: 0,
        potential,
      };
    }

    // 1. Check locked ledger or manual award first (never recomputed!)
    const locked = lockedByChallenge.get(ch.id) || manualByChallenge.get(ch.id);
    if (locked) {
      return {
        ...ch,
        window: win,
        status: 'locked',
        amount: locked.amount,
        source: locked.source || 'ledger',
        note: locked.note || locked.inputs?.note || null,
        computedAt: locked.computedAt || locked.awardedAt || null,
        snapshotStart: locked.snapshotStart || null,
        snapshotEnd: locked.snapshotEnd || null,
        contributors: [],
      };
    }

    // 2. Upcoming window
    if (!win || win.status === 'upcoming') {
      return {
        ...ch,
        window: win,
        status: 'upcoming',
        amount: 0,
        contributors: [],
      };
    }

    // 3. Missing baseline or snapshot
    if (win.missingBaseline) {
      return {
        ...ch,
        window: win,
        status: 'baseline_needed',
        amount: 0,
        contributors: [],
      };
    }

    if (win.missingEndSnapshot || !win.deltaResult) {
      return {
        ...ch,
        window: win,
        status: 'no_data',
        amount: 0,
        contributors: [],
      };
    }

    // 4. Compute from deltas
    const computed = evaluateConfirmedChallenge({
      challenge: ch,
      deltas: win.deltaResult.deltas,
      totalRaisedInWindow: win.deltaResult.totalRaisedInWindow,
      denominator,
    });

    return {
      ...ch,
      window: win,
      status: win.status === 'live' ? 'provisional' : 'ready_to_lock',
      ...computed,
      negativeWarnings: win.deltaResult.negativeWarnings,
      snapshotStart: win.startRes?.snapshot || null,
      snapshotEnd: win.endRes?.snapshot || null,
    };
  });

  const lockedTotal = challengeResults
    .filter((c) => c.confirmed && c.status === 'locked')
    .reduce((sum, c) => sum + c.amount, 0);

  const provisionalTotal = challengeResults
    .filter((c) => c.confirmed && (c.status === 'provisional' || c.status === 'ready_to_lock'))
    .reduce((sum, c) => sum + c.amount, 0);

  const activeWindow = windowResults.find((w) => w.status === 'live') || null;
  const countdownMs = activeWindow
    ? Math.max(0, Date.parse(activeWindow.activeEnd) - nowMs)
    : 0;

  return {
    nowIso: new Date(nowMs).toISOString(),
    fetchedCount,
    denominator,
    centerCampaignerCountConfig: CENTER_CAMPAIGNER_COUNT,
    lockedTotal,
    provisionalTotal,
    activeWindow,
    countdownMs,
    windows: windowResults,
    challenges: challengeResults,
    updatedAt: currentData?.updatedAt || null,
  };
}

/**
 * Append newly completed confirmed challenge results to data/rewards-ledger.json.
 * Never modifies or recomputes existing locked entries.
 */
export function lockClosedWindows({
  now = new Date(),
  windows = WINDOWS,
  challenges = CHALLENGES,
  currentData = null,
  history = null,
  baseline = null,
  manualAwards = null,
  ledger = { entries: [] },
  boundarySnapshots = null,
}) {
  const existingEntries = [...(ledger?.entries || [])];
  const alreadyLocked = new Set(
    existingEntries.filter((e) => e.status === 'locked').map((e) => e.challengeId)
  );

  const evalResult = evaluateRewards({
    now,
    windows,
    challenges,
    currentData,
    history,
    baseline,
    manualAwards,
    ledger,
    boundarySnapshots,
  });

  const newlyLocked = [];
  for (const ch of evalResult.challenges) {
    if (!ch.confirmed || alreadyLocked.has(ch.id)) continue;
    if (ch.status === 'ready_to_lock' && ch.window?.status === 'completed') {
      const entry = {
        challengeId: ch.id,
        windowId: ch.windowId,
        amount: ch.amount,
        status: 'locked',
        computedAt: evalResult.nowIso,
        snapshotStart: ch.snapshotStart?.fetchedAt || null,
        snapshotEnd: ch.snapshotEnd?.fetchedAt || null,
        inputs: ch.inputs || {},
      };
      existingEntries.push(entry);
      newlyLocked.push(entry);
      alreadyLocked.add(ch.id);
    }
  }

  return {
    ledger: { entries: existingEntries },
    newlyLocked,
  };
}
