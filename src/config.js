/**
 * Single source of truth for the U&I Peak Challenge Tracker.
 * Imported by both the React frontend and scripts/fetch-ketto.mjs.
 */

export const OVERALL_TARGET = 370000;
export const PER_PERSON_TARGET = 8500;
export const INDIVIDUAL_STAR_TARGET = 10000;
export const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export const KETTO_ROOT_URL = 'https://uandiforeverychild.ketto.org/';
export const KETTO_ACCESS_URL = 'uandiforeverychild.ketto.org';
export const KETTO_GROUP_PATH = ['Eagles', 'Sakkath Bengaluru', 'AMR'];

export const TEAMS = [
  {
    id: 'team-1',
    number: 1,
    name: 'Pavan Team',
    color: '#00F5D4',
    glow: 'rgba(0, 245, 212, 0.35)',
    mascot: 'hawk',
    members: [
      { name: 'Pavan', aliases: [] },
      { name: 'Tanisha', aliases: [] },
      { name: 'Ishitha', aliases: [] },
      { name: 'Padmashree', aliases: [] },
      { name: 'Sunaina', aliases: [] },
      { name: 'Shreya', aliases: [] },
    ],
  },
  {
    id: 'team-2',
    number: 2,
    name: 'Merlin Team',
    color: '#FF4ECD',
    glow: 'rgba(255, 78, 205, 0.35)',
    mascot: 'flame',
    members: [
      { name: 'Merlin', aliases: [] },
      { name: 'Anusha', aliases: [] },
      { name: 'Sreemoyee', aliases: [] },
      { name: 'Sristi', aliases: [] },
      { name: 'Murali', aliases: [] },
      { name: 'Ayesha', aliases: [] },
    ],
  },
  {
    id: 'team-3',
    number: 3,
    name: 'Adha Ambanis',
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.35)',
    mascot: 'bolt',
    members: [
      { name: 'Darshan', aliases: [] },
      { name: 'Likith', aliases: [] },
      { name: 'Neha', aliases: [] },
      { name: 'Preetham', aliases: [] },
      { name: 'Manasvi', aliases: [] },
      { name: 'Anitha', aliases: [] },
    ],
  },
  {
    id: 'team-4',
    number: 4,
    name: 'Aspiring Adanis',
    color: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.35)',
    mascot: 'shield',
    members: [
      { name: 'Mamatha', aliases: [] },
      { name: 'Hansika', aliases: [] },
      { name: 'Nagashree', aliases: [] },
      { name: 'Navya', aliases: [] },
      { name: 'Akanksha', aliases: [] },
      { name: 'Sreerakshitha', aliases: [] },
    ],
  },
  {
    id: 'team-5',
    number: 5,
    name: 'Siddharth Team',
    color: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.35)',
    mascot: 'compass',
    members: [
      { name: 'Siddharth', aliases: [] },
      { name: 'Chandana', aliases: [] },
      { name: 'Abaan', aliases: [] },
      { name: 'Dhrithi', aliases: [] },
      { name: 'Akshaya', aliases: [] },
      { name: 'Prerana', aliases: [] },
    ],
  },
  {
    id: 'team-6',
    number: 6,
    name: 'Titus Team',
    color: '#FB7185',
    glow: 'rgba(251, 113, 133, 0.35)',
    mascot: 'mountain',
    members: [
      { name: 'Titus', aliases: [] },
      { name: 'Srikanth', aliases: [] },
      { name: 'Prapti', aliases: [] },
      { name: 'Sneha', aliases: [] },
      { name: 'Shreyansh', aliases: []},
    ],
  },
  {
    id: 'team-7',
    number: 7,
    name: 'Tisha Team',
    color: '#34D399',
    glow: 'rgba(52, 211, 153, 0.35)',
    mascot: 'snowflake',
    members: [
      { name: 'Tisha', aliases: [] },
      { name: 'Dhruthi', aliases: [] },
      { name: 'Mahapurni', aliases: [] },
      { name: 'Saniya', aliases: [] },
      { name: 'Chitrashree', aliases: []},
    ],
  },
  {
    id: 'team-8',
    number: 8,
    name: 'Tanush Team',
    color: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.35)',
    mascot: 'rocket',
    members: [
      { name: 'Tanush', aliases: [] },
      { name: 'Priya', aliases: [] },
      { name: 'Sandhya', aliases: [] },
      { name: 'Mayasah', aliases: [] },
      { name: 'Sahaana', aliases: [] },
    ],
  },
];

export const SOLO_CAMPAIGNERS = [
  { name: 'Athish', aliases: ['Athish Raj'], role: 'AMR Solo Campaigner' },
];

export function getTierForPercent(percent) {
  if (percent >= 100) return { label: 'Peak Legend', icon: '👑', className: 'tier-legend' };
  if (percent >= 50) return { label: 'Summiteer', icon: '⛰️', className: 'tier-summiteer' };
  if (percent >= 25) return { label: 'Climber', icon: '🧗', className: 'tier-climber' };
  if (percent > 0) return { label: 'Rookie', icon: '🥾', className: 'tier-rookie' };
  return { label: 'Base Camp', icon: '⛺', className: 'tier-base' };
}
