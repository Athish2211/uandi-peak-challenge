/**
 * Data-driven configuration for U&I Center Rewards (Weekly Challenges only).
 * All timestamps use explicit IST (+05:30) offset.
 *
 * Open questions are represented explicitly in config flags below so they can
 * be answered without code changes.
 */

export const IST_TIMEZONE = 'Asia/Kolkata';

// ASSUMPTION: Default "pages live" start timestamp. Update when confirmed.
export const PAGES_LIVE_START = '2026-12-03T00:00:00+05:30';
export const PAGES_LIVE_IS_ASSUMPTION = true;

// Denominator for "% of campaigners" in Activation & Bonus: max(CENTER_CAMPAIGNER_COUNT, fetchedCount)
export const CENTER_CAMPAIGNER_COUNT = 48; // 44 volunteers + 4 leaders

// Configurable window modes: 'cumulative_from_pages_live' | 'window_only'
export const WINDOW_MODES = {
  WEEK_1: 'cumulative_from_pages_live',
  WEEK_2: 'cumulative_from_pages_live',
  WEEK_3: 'window_only',
  WEEK_4: 'window_only',
};

// Open questions config for unconfirmed challenges (confirmed: false -> NOT counted in totals)
export const TARGET_TAKEOVER_CONFIG = {
  countMeaning: 'campaigners_hitting_target', // 'campaigners_hitting_target' | 'center_campaigner_count'
  campaignerTargetAmount: 8250,
  include12PercentOnTop: true,
  tiers: [
    { minCount: 30, reward: 20000, label: '30+' },
    { minCount: 15, reward: 15000, label: '15–30' },
    { minCount: 0, reward: 7500, label: '<15' },
  ],
};

export const TOP_CAMPAIGNER_CONFIG = {
  milestones: [10000, 20000, 30000, 50000, 75000, 100000, 125000, 150000, 200000],
  rewardByMilestone: null, // Unconfirmed mapping
  isPerWeek: null, // Unconfirmed whether per-week or cumulative
};

export const EVERYBODY_WINS_CONFIG = {
  rate: 0.1, // 10% of raised
  windowId: null, // Unconfirmed window
  condition: null, // Unconfirmed condition
};

export const WINDOWS = [
  {
    id: 'ttd-1',
    label: 'TTD #1',
    title: 'Terrific Three Days #1',
    activeStart: '2026-11-30T00:00:00+05:30',
    activeEnd: '2026-12-02T23:59:59+05:30',
    measureStart: '2026-11-30T00:00:00+05:30',
    measureEnd: '2026-12-02T23:59:59+05:30',
    mode: 'window_only',
    manualAwardOnly: true,
  },
  {
    id: 'week-1',
    label: 'Week 1',
    title: 'Week 1 (Pages Live → 9 Dec)',
    activeStart: PAGES_LIVE_START,
    activeEnd: '2026-12-09T23:59:59+05:30',
    measureStart:
      WINDOW_MODES.WEEK_1 === 'cumulative_from_pages_live'
        ? PAGES_LIVE_START
        : PAGES_LIVE_START,
    measureEnd: '2026-12-09T23:59:59+05:30',
    mode: WINDOW_MODES.WEEK_1,
    requiresBaseline: true,
  },
  {
    id: 'week-2',
    label: 'Week 2',
    title: 'Week 2 (10 Dec → 16 Dec)',
    activeStart: '2026-12-10T00:00:00+05:30',
    activeEnd: '2026-12-16T23:59:59+05:30',
    measureStart:
      WINDOW_MODES.WEEK_2 === 'cumulative_from_pages_live'
        ? PAGES_LIVE_START
        : '2026-12-10T00:00:00+05:30',
    measureEnd: '2026-12-16T23:59:59+05:30',
    mode: WINDOW_MODES.WEEK_2,
    requiresBaseline: WINDOW_MODES.WEEK_2 === 'cumulative_from_pages_live',
  },
  {
    id: 'week-3',
    label: 'Week 3',
    title: 'Week 3 (17 Dec → 20 Dec)',
    activeStart: '2026-12-17T00:00:00+05:30',
    activeEnd: '2026-12-20T23:59:59+05:30',
    measureStart: '2026-12-17T00:00:00+05:30',
    measureEnd: '2026-12-20T23:59:59+05:30',
    mode: WINDOW_MODES.WEEK_3,
  },
  {
    id: 'ttd-2',
    label: 'TTD #2',
    title: 'Terrific Three Days #2',
    activeStart: '2027-01-05T00:00:00+05:30',
    activeEnd: '2027-01-07T23:59:59+05:30',
    measureStart: '2027-01-05T00:00:00+05:30',
    measureEnd: '2027-01-07T23:59:59+05:30',
    mode: 'window_only',
  },
  {
    id: 'week-4',
    label: 'Week 4',
    title: 'Week 4 (5 Jan → 13 Jan)',
    activeStart: '2027-01-05T00:00:00+05:30',
    activeEnd: '2027-01-13T23:59:59+05:30',
    measureStart: '2027-01-05T00:00:00+05:30',
    measureEnd: '2027-01-13T23:59:59+05:30',
    mode: WINDOW_MODES.WEEK_4,
  },
];

export const CHALLENGES = [
  {
    id: 'ttd-1-per-campaigner',
    windowId: 'ttd-1',
    name: 'Terrific Three Days #1',
    type: 'per_campaigner_tier',
    confirmed: true,
    manualAwardKey: 'ttd-1',
    ruleSummary: 'Per campaigner in 30 Nov – 2 Dec: ≥ ₹2,500 → ₹100; ≥ ₹5,000 → ₹400 (highest tier only)',
    tiers: [
      { minAmount: 5000, reward: 400, label: '₹5,000+ Tier' },
      { minAmount: 2500, reward: 100, label: '₹2,500+ Tier' },
    ],
  },
  {
    id: 'week-1-activation',
    windowId: 'week-1',
    name: 'Week 1 Activation & Bonus',
    type: 'activation_pct_tier',
    confirmed: true,
    ruleSummary: '65% past ₹1,000 → ₹2,500 | 65% past ₹2,000 → ₹5,000 | 50% past ₹6,000 → ₹7,500 (highest tier only)',
    tiers: [
      { minPct: 50, minAmount: 6000, reward: 7500, label: '50% past ₹6,000' },
      { minPct: 65, minAmount: 2000, reward: 5000, label: '65% past ₹2,000' },
      { minPct: 65, minAmount: 1000, reward: 2500, label: '65% past ₹1,000' },
    ],
  },
  {
    id: 'week-2-activation',
    windowId: 'week-2',
    name: 'Week 2 Activation & Bonus',
    type: 'activation_pct_tier',
    confirmed: true,
    ruleSummary: '65% past ₹1,000 → ₹2,500 | 65% past ₹2,000 → ₹5,000 | 50% past ₹6,000 → ₹7,500 (highest tier only)',
    tiers: [
      { minPct: 50, minAmount: 6000, reward: 7500, label: '50% past ₹6,000' },
      { minPct: 65, minAmount: 2000, reward: 5000, label: '65% past ₹2,000' },
      { minPct: 65, minAmount: 1000, reward: 2500, label: '65% past ₹1,000' },
    ],
  },
  {
    id: 'week-3-activation',
    windowId: 'week-3',
    name: 'Week 3 Activation & Bonus',
    type: 'activation_pct_tier',
    confirmed: true,
    ruleSummary: '65% past ₹1,000 → ₹2,500 | 65% past ₹2,000 → ₹5,000 | 50% past ₹6,000 → ₹7,500 (highest tier only)',
    tiers: [
      { minPct: 50, minAmount: 6000, reward: 7500, label: '50% past ₹6,000' },
      { minPct: 65, minAmount: 2000, reward: 5000, label: '65% past ₹2,000' },
      { minPct: 65, minAmount: 1000, reward: 2500, label: '65% past ₹1,000' },
    ],
  },
  {
    id: 'ttd-2-per-campaigner',
    windowId: 'ttd-2',
    name: 'Terrific Three Days #2',
    type: 'per_campaigner_tier',
    confirmed: true,
    ruleSummary: 'Per campaigner in 5 Jan – 7 Jan: ≥ ₹2,027 → ₹100',
    tiers: [
      { minAmount: 2027, reward: 100, label: '₹2,027+ Tier' },
    ],
  },
  {
    id: 'week-4-activation',
    windowId: 'week-4',
    name: 'Week 4 Activation & Bonus',
    type: 'activation_pct_tier',
    confirmed: true,
    ruleSummary: '65% past ₹1,000 → ₹2,500 | 65% past ₹2,000 → ₹5,000 | 50% past ₹6,000 → ₹7,500 (highest tier only)',
    tiers: [
      { minPct: 50, minAmount: 6000, reward: 7500, label: '50% past ₹6,000' },
      { minPct: 65, minAmount: 2000, reward: 5000, label: '65% past ₹2,000' },
      { minPct: 65, minAmount: 1000, reward: 2500, label: '65% past ₹1,000' },
    ],
  },
  // Unconfirmed challenges (never included in locked/provisional totals)
  {
    id: 'target-takeover',
    windowId: 'week-1',
    name: 'Target Takeover',
    type: 'target_takeover',
    confirmed: false,
    ruleSummary: '<15 → ₹7,500 | 15–30 → ₹15,000 | 30+ → ₹20,000, plus 12% of everything raised in the week',
    pendingQuestion:
      'Clarify whether "<15 / 15-30 / 30+" refers to center campaigner count or campaigners hitting target, and whether 12% stacks on top.',
  },
  {
    id: 'top-campaigner',
    windowId: 'week-1',
    name: 'Top Campaigner',
    type: 'top_campaigner',
    confirmed: false,
    ruleSummary: 'Milestones: ₹10K, ₹20K, ₹30K, ₹50K, ₹75K, ₹1L, ₹1.25L, ₹1.5L, ₹2L',
    pendingQuestion:
      'Clarify the exact reward per milestone and whether milestones reset weekly or apply cumulatively.',
  },
  {
    id: 'everybody-wins',
    windowId: 'week-1',
    name: 'The One Where Everybody Wins',
    type: 'everybody_wins',
    confirmed: false,
    ruleSummary: '10% of raised amount',
    pendingQuestion:
      'Clarify which window this applies to and the qualifying condition.',
  },
];

export const OPEN_QUESTIONS = [
  'Target Takeover: Are "<15 / 15-30 / 30+" the center’s total campaigner count or the number of campaigners hitting a target, and is the 12% paid on top?',
  'Top Campaigner: What is the reward for each milestone (₹10K–₹2L), and is it evaluated per week or overall?',
  'The One Where Everybody Wins: Which window does it apply to, and what is the qualifying condition for the 10% payout?',
  'Week 1 & Week 2 Activation & Bonus: Do they both use cumulative-from-pages-live amounts or week-only amounts?',
  `Exact PAGES_LIVE_START date/time in IST (currently assumed ${PAGES_LIVE_START}).`,
];
