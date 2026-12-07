import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  FileWarning,
  HelpCircle,
  Lock,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import CountUpNumber from '../components/CountUpNumber.jsx';
import { OPEN_QUESTIONS, PAGES_LIVE_IS_ASSUMPTION, PAGES_LIVE_START } from '../rewardsConfig.js';
import { evaluateRewards, formatIST } from '../lib/rewards.js';
import { formatINR, formatLocalTime, getNextUpdateCountdown } from '../utils/format.js';

function formatCountdownDHMS(ms) {
  if (ms <= 0) return '00h 00m 00s';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}h ${mm}m ${ss}s` : `${hh}h ${mm}m ${ss}s`;
}

function StatusBadge({ status }) {
  const map = {
    completed: { label: 'Completed', cls: 'rw-badge-completed' },
    locked: { label: 'Locked', cls: 'rw-badge-locked' },
    live: { label: 'Live', cls: 'rw-badge-live' },
    provisional: { label: 'Provisional', cls: 'rw-badge-provisional' },
    ready_to_lock: { label: 'Closing', cls: 'rw-badge-provisional' },
    upcoming: { label: 'Upcoming', cls: 'rw-badge-upcoming' },
    baseline_needed: { label: 'Baseline Needed', cls: 'rw-badge-warn' },
    no_data: { label: 'No Data Yet', cls: 'rw-badge-warn' },
    unconfirmed: { label: 'Rules Pending Confirmation', cls: 'rw-badge-pending' },
  };
  const info = map[status] || { label: status, cls: 'rw-badge-upcoming' };
  return (
    <span className={`rw-status-badge ${info.cls}`}>
      {status === 'locked' && <Lock size={11} aria-hidden="true" />}
      <span>{info.label}</span>
    </span>
  );
}

export default function RewardsPage({ currentData, rewardsBundle, fetchError }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [expandedContribs, setExpandedContribs] = useState({});
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const evaluation = useMemo(
    () =>
      evaluateRewards({
        now: new Date(nowMs),
        currentData,
        history: rewardsBundle?.history,
        baseline: rewardsBundle?.baseline,
        manualAwards: rewardsBundle?.manualAwards,
        ledger: rewardsBundle?.ledger,
      }),
    [nowMs, currentData, rewardsBundle]
  );

  const toggleContrib = (id) => {
    setExpandedContribs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const confirmedChallenges = evaluation.challenges.filter((c) => c.confirmed);
  const unconfirmedChallenges = evaluation.challenges.filter((c) => !c.confirmed);
  const lastUpdatedText = formatLocalTime(currentData?.updatedAt);
  const countdownUpdate = getNextUpdateCountdown(currentData?.updatedAt, nowMs);

  return (
    <>
      {/* 1. HERO: LOCKED EARNINGS + PROVISIONAL LINE */}
      <header className="hero-card rw-hero-card">
        <div className="hero-title-wrap">
          <div className="rw-kicker-pill">
            <Award size={14} aria-hidden="true" />
            <span>AMR WEEKLY CHALLENGES REWARDS</span>
          </div>
          <h1 className="hero-title">CENTER REWARDS</h1>
          <p className="hero-tagline">
            Weekly Challenge earnings only (excludes Peak % incentive, Rolling Challenges &amp; Corporate Influencer).
          </p>
        </div>

        <div className="rw-coin-panel">
          <div className="rw-coin-label">
            <Coins size={18} className="heading-icon-gold" aria-hidden="true" />
            <span className="pixel-tag">CENTER REWARDS EARNED (LOCKED)</span>
          </div>
          <div className="rw-coin-value">
            <CountUpNumber value={evaluation.lockedTotal} formatter={formatINR} />
          </div>
          <p className="rw-provisional-line">
            <span>
              + <strong>{formatINR(evaluation.provisionalTotal)}</strong> provisional this week
            </span>
            {evaluation.activeWindow && (
              <span className="rw-provisional-note">
                {' '}· Provisional until {evaluation.activeWindow.label} closes
              </span>
            )}
          </p>

          <div className="rw-meta-strip">
            <span className="rw-meta-chip">
              <Users size={13} aria-hidden="true" />
              <span>
                Campaigners denominator: <strong>{evaluation.denominator}</strong>{' '}
                ({evaluation.fetchedCount} fetched on Ketto, min {evaluation.centerCampaignerCountConfig})
              </span>
            </span>
            {evaluation.activeWindow && (
              <span className="rw-meta-chip rw-meta-chip-live">
                <Clock size={13} aria-hidden="true" />
                <span>
                  {evaluation.activeWindow.label} ends in{' '}
                  <strong>{formatCountdownDHMS(evaluation.countdownMs)}</strong>
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* 2. TIMELINE OF WINDOWS */}
      <section aria-label="Challenge windows timeline">
        <div className="section-heading-row">
          <div className="section-heading">
            <Calendar size={18} className="heading-icon-cyan" aria-hidden="true" />
            <h2>CHALLENGE TIMELINE (IST)</h2>
          </div>
          <span className="section-sub">
            All dates in Asia/Kolkata (+05:30)
            {PAGES_LIVE_IS_ASSUMPTION ? ' · Pages Live assumed 3 Dec 00:00' : ''}
          </span>
        </div>

        <div className="rw-timeline-grid">
          {evaluation.windows.map((win) => (
            <div key={win.id} className={`rw-timeline-card rw-tl-${win.status}`}>
              <div className="rw-tl-top">
                <span className="pixel-tag">{win.label}</span>
                <StatusBadge status={win.status} />
              </div>
              <div className="rw-tl-title">{win.title}</div>
              <div className="rw-tl-dates">
                {formatIST(win.activeStart)} → {formatIST(win.activeEnd)}
              </div>
              {win.mode === 'cumulative_from_pages_live' && (
                <div className="rw-tl-mode">Cumulative from Pages Live</div>
              )}
              {win.status === 'live' && (
                <div className="rw-tl-countdown">
                  Ends in {formatCountdownDHMS(evaluation.countdownMs)}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. CONFIRMED WEEKLY CHALLENGE CARDS */}
      <section aria-label="Weekly challenges breakdown">
        <div className="section-heading-row">
          <div className="section-heading">
            <Sparkles size={18} className="heading-icon-gold" aria-hidden="true" />
            <h2>WEEKLY CHALLENGE CARDS</h2>
          </div>
          <span className="section-sub">
            Non-stacking tiers · Highest achieved tier pays
          </span>
        </div>

        <div className="rw-cards-grid">
          {confirmedChallenges.map((ch) => {
            const isExpanded = Boolean(expandedContribs[ch.id]);
            const contribs = ch.contributors || [];
            const visibleContribs = isExpanded ? contribs : contribs.slice(0, 8);
            const showEndSnap = ch.snapshotEnd && ch.window?.status === 'completed';

            return (
              <article key={ch.id} className={`rw-card rw-card-${ch.status}`}>
                <div className="rw-card-header">
                  <div>
                    <span className="pixel-tag">{ch.window?.label || ch.windowId}</span>
                    <h3 className="rw-card-title">{ch.name}</h3>
                  </div>
                  <StatusBadge status={ch.status} />
                </div>

                <p className="rw-rule-text">{ch.ruleSummary}</p>

                {ch.status === 'baseline_needed' ? (
                  <div className="rw-baseline-box" role="status">
                    <div className="rw-baseline-title">
                      <FileWarning size={16} aria-hidden="true" />
                      <span>Baseline Needed for {ch.window?.label}</span>
                    </div>
                    <p>
                      Ketto gates per-donation timestamps behind phone OTP, so we need the initial{' '}
                      <strong>{formatIST(PAGES_LIVE_START)}</strong> snapshot in{' '}
                      <code>data/baseline.json</code> before computing Week 1 deltas.
                    </p>
                    <ol className="rw-baseline-steps">
                      <li>
                        Open <code>data/baseline.json</code> and replace <code>null</code> with each campaigner&apos;s total raised as of Pages Live.
                      </li>
                      <li>
                        Change <code>&quot;status&quot;: &quot;template&quot;</code> to <code>&quot;ready&quot;</code>, commit, and push.
                      </li>
                    </ol>
                  </div>
                ) : ch.status === 'upcoming' ? (
                  <div className="rw-upcoming-box">
                    Window opens {formatIST(ch.window?.activeStart)} · No data yet.
                  </div>
                ) : ch.status === 'no_data' ? (
                  <div className="rw-upcoming-box">No boundary snapshot data yet.</div>
                ) : (
                  <>
                    <div className="rw-reward-row">
                      <div>
                        <div className="rw-reward-label">
                          {ch.status === 'locked' ? 'LOCKED REWARD' : 'PROVISIONAL REWARD'}
                        </div>
                        <div className="rw-reward-amount">{formatINR(ch.amount)}</div>
                      </div>
                      {ch.status === 'provisional' && (
                        <span className="rw-prov-pill">Provisional until window closes</span>
                      )}
                    </div>

                    {ch.note && (
                      <p className="rw-manual-note">
                        Source: <strong>{ch.source}</strong> — {ch.note}
                      </p>
                    )}

                    {ch.progressText && (
                      <div className="rw-progress-wrap">
                        <div className="rw-progress-text">{ch.progressText}</div>
                        <div
                          className="xp-bar-track"
                          role="progressbar"
                          aria-label={`${ch.name} progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(ch.progressPct || 0)}
                        >
                          <div
                            className="xp-bar-fill"
                            style={{
                              width: `${Math.min(100, ch.progressPct || 0)}%`,
                              '--team-color': ch.status === 'locked' ? '#34D399' : '#38BDF8',
                              '--team-glow': 'rgba(56, 189, 248, 0.35)',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {showEndSnap && (
                      <div className="rw-snap-info">
                        <span>
                          Window closing snapshot taken at {formatIST(ch.snapshotEnd.fetchedAt)}
                        </span>
                        {ch.snapshotEnd.isApproximate && (
                          <span className="rw-approx-badge" title={`±${ch.snapshotEnd.distanceMinutes} min from exact close`}>
                            <AlertTriangle size={12} aria-hidden="true" />
                            <span>approximate ({ch.snapshotEnd.distanceMinutes}m)</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Who's contributing list */}
                    {contribs.length > 0 && (
                      <div className="rw-contrib-block">
                        <div className="rw-contrib-header">
                          <span>Who&apos;s Contributing ({contribs.length})</span>
                          {contribs.length > 8 && (
                            <button
                              type="button"
                              className="rw-expand-btn"
                              onClick={() => toggleContrib(ch.id)}
                            >
                              {isExpanded ? 'Show top 8' : `Show all ${contribs.length}`}
                            </button>
                          )}
                        </div>
                        <ul className="member-list">
                          {visibleContribs.map((person) => (
                            <li
                              key={person.name}
                              className={`member-row ${person.tier ? 'member-row-star' : ''} ${
                                person.amount === 0 ? 'member-row-zero' : ''
                              }`}
                            >
                              <div className="member-name-wrap">
                                <span className="member-name">{person.name}</span>
                                {person.tier && (
                                  <span className="rw-tier-chip">{person.tier.label}</span>
                                )}
                              </div>
                              <span className="member-raised">{formatINR(person.amount)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. UNCONFIRMED CHALLENGES */}
      <section aria-label="Unconfirmed challenges">
        <div className="section-heading-row">
          <div className="section-heading">
            <HelpCircle size={18} className="heading-icon-muted" aria-hidden="true" />
            <h2>PENDING CONFIRMATION</h2>
          </div>
          <span className="section-sub">
            Not counted in any total until rules are confirmed
          </span>
        </div>

        <div className="rw-cards-grid rw-unconfirmed-grid">
          {unconfirmedChallenges.map((ch) => (
            <article key={ch.id} className="rw-card rw-card-unconfirmed">
              <div className="rw-card-header">
                <div>
                  <span className="pixel-tag">
                    {ch.window ? `${ch.window.label} · UNCONFIRMED` : 'UNCONFIRMED'}
                  </span>
                  <h3 className="rw-card-title">{ch.name}</h3>
                </div>
                <StatusBadge status="unconfirmed" />
              </div>

              <p className="rw-rule-text">{ch.ruleSummary}</p>
              <p className="rw-pending-question">{ch.pendingQuestion}</p>

              {ch.window?.missingBaseline ? (
                <div className="rw-potential-box">
                  <span className="rw-potential-detail">
                    Baseline needed in <code>data/baseline.json</code> (as of {formatIST(PAGES_LIVE_START)}) before computing {ch.window.label} deltas.
                  </span>
                </div>
              ) : ch.potential?.amount !== null && ch.potential?.amount !== undefined ? (
                <div className="rw-potential-box">
                  <span className="rw-potential-label">POTENTIAL (NOT COUNTED):</span>
                  <strong>{formatINR(ch.potential.amount)}</strong>
                  <span className="rw-potential-detail">{ch.potential.detail}</span>
                </div>
              ) : (
                <div className="rw-potential-box">
                  <span className="rw-potential-detail">
                    {ch.potential?.detail || 'Reward mapping pending confirmation'}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 5. COLLAPSIBLE: HOW THIS IS CALCULATED */}
      <section className="rw-how-section" aria-label="How rewards are calculated">
        <button
          type="button"
          className="rw-how-toggle"
          aria-expanded={howItWorksOpen}
          onClick={() => setHowItWorksOpen((v) => !v)}
        >
          <span>How this is calculated &amp; Open Questions</span>
          {howItWorksOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {howItWorksOpen && (
          <div className="rw-how-body">
            <ul>
              <li>
                <strong>Window Deltas:</strong> Ketto exposes lifetime raised totals per campaigner (per-donation timestamps are gated behind phone OTP). Each campaigner&apos;s window amount equals <code>endTotal − startTotal</code>, clamped at <code>₹0</code> (negative deltas from refunds/corrections are logged).
              </li>
              <li>
                <strong>All AMR Campaigners:</strong> Calculations include every campaigner fetched on Ketto AMR, not only the 8 squads. Activation percentages use <code>max({evaluation.centerCampaignerCountConfig}, fetchedCount)</code> ({evaluation.denominator} currently).
              </li>
              <li>
                <strong>Non-Stacking Tiers &amp; Locking:</strong> Only the single highest tier reached pays per challenge. Completed windows lock permanently into <code>data/rewards-ledger.json</code>; live windows remain provisional until closing.
              </li>
              <li>
                <strong>Manual Award (TTD #1):</strong> Locked at <code>₹1,500</code> from <code>data/manual-awards.json</code>.
              </li>
            </ul>

            <div className="rw-open-questions">
              <h4>Open Questions (configurable in src/rewardsConfig.js)</h4>
              <ol>
                {OPEN_QUESTIONS.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </section>

      <footer className="site-footer">
        <div className="footer-info">
          <p className="footer-sync-line">
            <RefreshCw size={14} aria-hidden="true" />
            <span>
              Last updated: <strong>{lastUpdatedText}</strong> · next update in{' '}
              <strong>{countdownUpdate}</strong>
            </span>
          </p>
          <p className="footer-note">
            Data is sourced from Ketto and refreshes automatically every 30 minutes (plus window boundary runs).
            {fetchError ? ' Showing last saved snapshot.' : ''}
          </p>
        </div>
      </footer>
    </>
  );
}
