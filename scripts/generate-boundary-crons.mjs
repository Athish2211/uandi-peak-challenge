import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WINDOWS } from '../src/rewardsConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKFLOW_PATH = path.resolve(__dirname, '../.github/workflows/boundary-fetch.yml');

function toUtcCron(dateMs, label) {
  const d = new Date(dateMs);
  const min = d.getUTCMinutes();
  const hour = d.getUTCHours();
  const day = d.getUTCDate();
  const month = d.getUTCMonth() + 1;
  return `    - cron: '${min} ${hour} ${day} ${month} *' # ${label} (${d.toISOString()})`;
}

export function buildBoundaryCronLines(windows = WINDOWS) {
  const scheduledMs = [];
  const lines = [];

  for (const w of windows) {
    const boundaries = [
      { kind: 'start', iso: w.activeStart },
      { kind: 'end', iso: w.activeEnd },
    ];
    for (const b of boundaries) {
      const baseMs = Date.parse(b.iso);
      if (Number.isNaN(baseMs)) continue;

      // Schedule ~9 min before and ~2 min after each IST boundary in UTC
      const offsets = [
        { deltaMs: -9 * 60 * 1000, tag: `${w.id} ${b.kind} pre-check` },
        { deltaMs: 2 * 60 * 1000, tag: `${w.id} ${b.kind} post-close` },
      ];

      for (const off of offsets) {
        const targetMs = baseMs + off.deltaMs;
        // Deduplicate if another boundary cron is already within 3 minutes
        const tooClose = scheduledMs.some((ms) => Math.abs(ms - targetMs) < 3 * 60 * 1000);
        if (!tooClose) {
          scheduledMs.push(targetMs);
          lines.push(toUtcCron(targetMs, off.tag));
        }
      }
    }
  }

  return lines;
}

async function main() {
  const lines = buildBoundaryCronLines();
  const block = [
    '    # BEGIN GENERATED CRONS (run: npm run generate:crons)',
    ...lines,
    '    # END GENERATED CRONS',
  ].join('\n');

  try {
    const existing = await fs.readFile(WORKFLOW_PATH, 'utf8');
    const updated = existing.replace(
      /[ \t]*# BEGIN GENERATED CRONS[\s\S]*?# END GENERATED CRONS/,
      block
    );
    await fs.writeFile(WORKFLOW_PATH, updated, 'utf8');
    console.log(`Updated ${WORKFLOW_PATH} with ${lines.length} boundary cron entries:`);
  } catch {
    console.log('Generated boundary cron entries:');
  }
  console.log(block);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
