import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeWindowDeltas,
  evaluateRewards,
  findBoundarySnapshot,
  getCampaignerDenominator,
  getWindowStatus,
  lockClosedWindows,
  selectActivationTier,
  selectHighestTier,
} from './rewards.js';
import { CHALLENGES, WINDOWS } from '../rewardsConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

describe('rewards engine unit tests', () => {
  it('selects highest per-campaigner tier without stacking (TTD)', () => {
    const ttd1 = CHALLENGES.find((c) => c.id === 'ttd-1-per-campaigner');
    assert.equal(selectHighestTier(ttd1.tiers, 2499), null);
    assert.equal(selectHighestTier(ttd1.tiers, 2500).reward, 100);
    assert.equal(selectHighestTier(ttd1.tiers, 4999).reward, 100);
    // ≥ ₹5,000 pays ₹400 only (not 100 + 400 = 500)
    assert.equal(selectHighestTier(ttd1.tiers, 5000).reward, 400);

    const ttd2 = CHALLENGES.find((c) => c.id === 'ttd-2-per-campaigner');
    assert.equal(selectHighestTier(ttd2.tiers, 2026), null);
    assert.equal(selectHighestTier(ttd2.tiers, 2027).reward, 100);
  });

  it('selects highest Activation & Bonus tier without stacking using 65% and 50% thresholds', () => {
    const wk2 = CHALLENGES.find((c) => c.id === 'week-2-activation');
    const denom = getCampaignerDenominator(40); // max(48, 40) = 48
    assert.equal(denom, 48);

    // 31 / 48 = 64.58% < 65% -> none
    const below65 = Array.from({ length: 48 }, (_, i) => (i < 31 ? 1500 : 0));
    assert.equal(selectActivationTier(wk2.tiers, below65, denom).achievedTier, null);

    // 32 / 48 = 66.67% >= 65% past ₹1,000 -> ₹2,500
    const hit2500 = Array.from({ length: 48 }, (_, i) => (i < 32 ? 1200 : 0));
    assert.equal(selectActivationTier(wk2.tiers, hit2500, denom).achievedTier.reward, 2500);

    // 32 / 48 >= 65% past ₹2,000 -> ₹5,000 (not stacked with 2,500)
    const hit5000 = Array.from({ length: 48 }, (_, i) => (i < 32 ? 2500 : 0));
    assert.equal(selectActivationTier(wk2.tiers, hit5000, denom).achievedTier.reward, 5000);

    // 24 / 48 = 50.0% >= 50% past ₹6,000 -> ₹7,500 (highest tier)
    const hit7500 = Array.from({ length: 48 }, (_, i) => (i < 24 ? 6000 : 0));
    assert.equal(selectActivationTier(wk2.tiers, hit7500, denom).achievedTier.reward, 7500);

    // Denominator expands when fetchedCount > 48
    assert.equal(getCampaignerDenominator(52), 52);
  });

  it('computes window deltas and clamps negative deltas to 0 with warning', () => {
    const warnings = [];
    const res = computeWindowDeltas({
      startTotals: { Alice: 1000, Bob: 2500 },
      endTotals: { Alice: 3500, Bob: 2000, Carol: 900 },
      onNegative: (w) => warnings.push(w),
    });

    assert.equal(res.deltas.Alice, 2500);
    assert.equal(res.deltas.Bob, 0);
    assert.equal(res.deltas.Carol, 900);
    assert.equal(res.totalRaisedInWindow, 3400);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].name, 'Bob');
    assert.equal(warnings[0].rawDelta, -500);
  });

  it('computes window status accurately for IST timestamps and locks closed windows once', () => {
    const ttd1Win = WINDOWS.find((w) => w.id === 'ttd-1');
    const wk1Win = WINDOWS.find((w) => w.id === 'week-1');
    const wk2Win = WINDOWS.find((w) => w.id === 'week-2');

    const dec7MorningIst = Date.parse('2026-12-07T10:00:00+05:30');
    assert.equal(getWindowStatus(ttd1Win, dec7MorningIst), 'completed');
    assert.equal(getWindowStatus(wk1Win, dec7MorningIst), 'live');
    assert.equal(getWindowStatus(wk2Win, dec7MorningIst), 'upcoming');

    // Lock Week 2 after it closes (17 Dec 2026) and verify locked entries never recompute
    const snapshots = [
      {
        fetchedAt: '2026-12-16T23:45:00+05:30',
        campaigners: Object.fromEntries(
          Array.from({ length: 48 }, (_, i) => [`Person ${i + 1}`, i < 35 ? 2500 : 0])
        ),
      },
    ];
    const baseline = {
      status: 'ready',
      asOf: '2026-12-03T00:00:00+05:30',
      campaigners: Object.fromEntries(
        Array.from({ length: 48 }, (_, i) => [`Person ${i + 1}`, 0])
      ),
    };

    const snapCheck = findBoundarySnapshot(snapshots, '2026-12-16T23:59:59+05:30');
    assert.equal(snapCheck.isApproximate, true);
    assert.ok(snapCheck.distanceMinutes > 10);

    const lock1 = lockClosedWindows({
      now: new Date('2026-12-17T00:05:00+05:30'),
      history: { snapshots },
      baseline,
      ledger: {
        entries: [
          {
            challengeId: 'ttd-1-per-campaigner',
            windowId: 'ttd-1',
            amount: 1500,
            status: 'locked',
            computedAt: '2026-12-03T12:00:00+05:30',
          },
        ],
      },
    });

    assert.equal(lock1.newlyLocked.length, 1);
    assert.equal(lock1.newlyLocked[0].challengeId, 'week-2-activation');
    assert.equal(lock1.newlyLocked[0].amount, 5000);

    // Running lock again with mutated snapshots MUST NOT recompute already-locked entry
    const lock2 = lockClosedWindows({
      now: new Date('2026-12-17T01:00:00+05:30'),
      history: { snapshots: [] },
      baseline: { status: 'template', campaigners: {} },
      ledger: lock1.ledger,
    });
    assert.equal(lock2.newlyLocked.length, 0);
    const wk2Locked = lock2.ledger.entries.find((e) => e.challengeId === 'week-2-activation');
    assert.equal(wk2Locked.amount, 5000);
  });

  it('fixture: mocks now = 7 Dec 2026 10:00 IST with repo data files', async () => {
    const manualAwards = JSON.parse(
      await fs.readFile(path.join(ROOT, 'data/manual-awards.json'), 'utf8')
    );
    const ledger = JSON.parse(
      await fs.readFile(path.join(ROOT, 'data/rewards-ledger.json'), 'utf8')
    );
    const baseline = JSON.parse(
      await fs.readFile(path.join(ROOT, 'data/baseline.json'), 'utf8')
    );
    const currentData = JSON.parse(
      await fs.readFile(path.join(ROOT, 'public/data.json'), 'utf8')
    );

    const result = evaluateRewards({
      now: new Date('2026-12-07T10:00:00+05:30'),
      currentData,
      baseline,
      manualAwards,
      ledger,
      history: { snapshots: [] },
    });

    assert.equal(result.lockedTotal, 1500);
    assert.equal(result.provisionalTotal, 0);

    const byWindowId = Object.fromEntries(result.windows.map((w) => [w.id, w]));
    assert.equal(byWindowId['ttd-1'].status, 'completed');
    assert.equal(byWindowId['week-1'].status, 'live');
    assert.equal(byWindowId['week-2'].status, 'upcoming');
    assert.equal(byWindowId['week-3'].status, 'upcoming');
    assert.equal(byWindowId['ttd-2'].status, 'upcoming');
    assert.equal(byWindowId['week-4'].status, 'upcoming');

    const ttd1 = result.challenges.find((c) => c.id === 'ttd-1-per-campaigner');
    assert.equal(ttd1.status, 'locked');
    assert.equal(ttd1.amount, 1500);

    assert.equal(result.challenges.find((c) => c.id === 'week-1-activation'), undefined);
    const topCamp = result.challenges.find((c) => c.id === 'top-campaigner');
    assert.equal(topCamp.windowId, 'week-1');
    assert.equal(topCamp.status, 'unconfirmed');

    // Unconfirmed challenges must never contribute to totals
    const unconfirmed = result.challenges.filter((c) => !c.confirmed);
    assert.equal(unconfirmed.length, 3);
    assert.ok(unconfirmed.every((c) => c.amount === 0 && c.status === 'unconfirmed'));
  });
});
