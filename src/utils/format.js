import {
  INDIVIDUAL_STAR_TARGET,
  OVERALL_TARGET,
  PER_PERSON_TARGET,
  REFRESH_INTERVAL_MS,
  SOLO_CAMPAIGNERS,
  TEAMS,
  getTierForPercent,
} from '../config.js';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const value = Math.round(Number(amount) || 0);
  return `₹${inrFormatter.format(value)}`;
}

export function normalizeKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildChallengeState(data) {
  const byName = new Map();
  for (const c of data?.campaigners || []) {
    byName.set(normalizeKey(c.name), c);
  }

  const teams = TEAMS.map((team) => {
    const members = team.members
      .map((member) => {
        const record = byName.get(normalizeKey(member.name));
        const raised = Math.max(0, Math.round(Number(record?.raised) || 0));
        return {
          name: member.name,
          kettoName: record?.kettoName || null,
          url: record?.url || null,
          raised,
          hasStar: raised >= INDIVIDUAL_STAR_TARGET,
        };
      })
      .sort((a, b) => b.raised - a.raised || a.name.localeCompare(b.name));

    const target = team.members.length * PER_PERSON_TARGET;
    const raised = members.reduce((sum, m) => sum + m.raised, 0);
    const rawPercent = target > 0 ? (raised / target) * 100 : 0;
    const displayPercent = Math.min(100, rawPercent);
    const goalReached = raised >= target && target > 0;
    const tier = getTierForPercent(rawPercent);

    return {
      ...team,
      members,
      memberCount: team.members.length,
      target,
      raised,
      remaining: Math.max(0, target - raised),
      rawPercent,
      displayPercent,
      goalReached,
      tier,
    };
  });

  const rankedTeams = [...teams].sort((a, b) => {
    if (Math.abs(b.rawPercent - a.rawPercent) > 1e-6) {
      return b.rawPercent - a.rawPercent;
    }
    if (b.raised !== a.raised) return b.raised - a.raised;
    return a.number - b.number;
  });

  const rankByTeamId = new Map();
  rankedTeams.forEach((team, idx) => {
    rankByTeamId.set(team.id, idx + 1);
  });

  const teamsWithRank = teams.map((t) => ({
    ...t,
    rank: rankByTeamId.get(t.id),
  }));

  const soloByName = new Map();
  for (const s of data?.soloCampaigners || []) {
    soloByName.set(normalizeKey(s.name), s);
  }

  const soloCampaigners = SOLO_CAMPAIGNERS.map((solo) => {
    const record =
      soloByName.get(normalizeKey(solo.name)) ||
      byName.get(normalizeKey(solo.name));
    const raised = Math.max(0, Math.round(Number(record?.raised) || 0));
    return {
      name: solo.name,
      role: solo.role || 'AMR Solo Campaigner',
      kettoName: record?.kettoName || null,
      url: record?.url || null,
      raised,
      hasStar: raised >= INDIVIDUAL_STAR_TARGET,
    };
  });

  const teamsRaised = teams.reduce((sum, t) => sum + t.raised, 0);
  const soloRaised = soloCampaigners.reduce((sum, s) => sum + s.raised, 0);
  const unmatchedRaised = (data?.unmatched || []).reduce(
    (sum, u) => sum + Math.max(0, Math.round(Number(u.raised) || 0)),
    0
  );
  const computedAmrTotal = teamsRaised + soloRaised + unmatchedRaised;
  const overallRaised =
    typeof data?.groupRaised === 'number' && data.groupRaised >= computedAmrTotal
      ? Math.round(data.groupRaised)
      : computedAmrTotal;

  const overallRawPercent =
    OVERALL_TARGET > 0 ? (overallRaised / OVERALL_TARGET) * 100 : 0;
  const overallDisplayPercent = Math.min(100, overallRawPercent);
  const overallRemaining = Math.max(0, OVERALL_TARGET - overallRaised);

  return {
    teams: teamsWithRank,
    rankedTeams: rankedTeams.map((t, idx) => ({ ...t, rank: idx + 1 })),
    soloCampaigners,
    teamsRaised,
    otherAmrRaised: Math.max(0, overallRaised - teamsRaised),
    overallRaised,
    overallTarget: OVERALL_TARGET,
    overallRemaining,
    overallRawPercent,
    overallDisplayPercent,
    updatedAt: data?.updatedAt || null,
  };
}

export function formatLocalTime(isoString) {
  if (!isoString) return 'Pending first sync';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Pending first sync';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getNextUpdateCountdown(updatedAt, nowMs = Date.now()) {
  if (!updatedAt) {
    // Next 6-hour UTC cron boundary (00:00, 06:00, 12:00, 18:00 UTC)
    const nextUtc =
      Math.ceil(nowMs / REFRESH_INTERVAL_MS) * REFRESH_INTERVAL_MS;
    return formatDurationHHMM(Math.max(0, nextUtc - nowMs));
  }

  const lastMs = new Date(updatedAt).getTime();
  if (Number.isNaN(lastMs)) return '06:00';

  let nextMs = lastMs + REFRESH_INTERVAL_MS;
  while (nextMs <= nowMs) {
    nextMs += REFRESH_INTERVAL_MS;
  }
  return formatDurationHHMM(nextMs - nowMs);
}

function formatDurationHHMM(ms) {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
