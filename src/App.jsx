import { useCallback, useEffect, useMemo, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { Clock, ExternalLink, Flame, Mountain, RefreshCw, Sparkles, Star, User } from 'lucide-react';
import CountUpNumber from './components/CountUpNumber.jsx';
import LeaderboardStrip from './components/LeaderboardStrip.jsx';
import NavBar from './components/NavBar.jsx';
import SummitIllustration from './components/SummitIllustration.jsx';
import TeamCard from './components/TeamCard.jsx';
import RewardsPage from './pages/RewardsPage.jsx';
import { PER_PERSON_TARGET, REFRESH_INTERVAL_MS } from './config.js';
import {
  buildChallengeState,
  formatINR,
  formatLocalTime,
  getNextUpdateCountdown,
} from './utils/format.js';

// Deterministic starfield positions so SSR/re-renders never flicker
const STARS = Array.from({ length: 38 }, (_, i) => ({
  id: i,
  left: `${((i * 37 + 13) % 97) + 1}%`,
  top: `${((i * 53 + 7) % 92) + 2}%`,
  size: (i % 3) + 1.5,
  delay: `${(i % 7) * 0.7}s`,
  duration: `${3.2 + (i % 5) * 0.9}s`,
}));

function PeakChallengePage({ rawData, fetchError }) {
  const [highlightedId, setHighlightedId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const clockId = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(clockId);
  }, []);

  const state = useMemo(() => buildChallengeState(rawData), [rawData]);

  const handleSelectTeam = (teamId) => {
    const el = document.getElementById(teamId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(teamId);
      setTimeout(() => {
        setHighlightedId((prev) => (prev === teamId ? null : prev));
      }, 1800);
    }
  };

  const bossPctRounded = Math.round(state.overallDisplayPercent);
  const lastUpdatedText = formatLocalTime(state.updatedAt);
  const countdownText = getNextUpdateCountdown(state.updatedAt, nowMs);
  const leaderTeam = state.rankedTeams[0];

  return (
    <>
      {/* 1. HERO HEADER & BOSS HP BAR */}
      <header className="hero-card">
        <div className="hero-title-wrap">
          <h1 className="hero-title">PEAK CHALLENGE</h1>
          <p className="hero-tagline">
            8 squads climbing together to fund education &amp; mentorship for underserved children.
          </p>
        </div>

        {/* Boss HP / Overall Summit Progress Bar */}
        <div className="boss-panel">
          <div className="boss-panel-header">
            <div className="boss-label">
              <Flame size={16} className="boss-flame" aria-hidden="true" />
              <span className="pixel-tag">COMBINED SUMMIT TARGET</span>
            </div>
            <div className="boss-remaining">
              {state.overallRemaining > 0 ? (
                <>
                  <span className="remaining-amount">
                    {formatINR(state.overallRemaining)}
                  </span>{' '}
                  remaining to peak
                </>
              ) : (
                <span className="summit-conquered">
                  <Sparkles size={14} aria-hidden="true" /> SUMMIT CONQUERED!
                </span>
              )}
            </div>
          </div>

          <div className="boss-numbers-row">
            <div className="boss-raised-group">
              <span className="boss-raised">
                <CountUpNumber value={state.overallRaised} formatter={formatINR} />
              </span>
              <span className="boss-target">
                / {formatINR(state.overallTarget)}
              </span>
            </div>
            <span className="boss-pct-pill">{bossPctRounded}%</span>
          </div>

          <div
            className="boss-bar-track"
            role="progressbar"
            aria-label="Overall U&I Peak Challenge progress toward ₹3,70,000 target"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={bossPctRounded}
          >
            <div
              className="boss-bar-fill"
              style={{ width: `${state.overallDisplayPercent}%` }}
            >
              <span className="xp-bar-shine" aria-hidden="true" />
            </div>
          </div>

          <div className="hero-quick-stats">
            <div className="hero-stat-left">
              <span>
                Leading Squad:{' '}
                <strong style={{ color: leaderTeam?.color }}>
                  Team {leaderTeam?.number} · {leaderTeam?.name}
                </strong>
              </span>
              <span className="amr-breakdown">
                Squads: <strong>{formatINR(state.teamsRaised)}</strong>
                {' · '}
                Solo &amp; Other AMR: <strong>{formatINR(state.otherAmrRaised)}</strong>
              </span>
            </div>
            <span className="sync-pill">
              <Clock size={13} aria-hidden="true" />
              <span>Last updated: {lastUpdatedText}</span>
              <span className="sync-sep" aria-hidden="true">·</span>
              <span>next update in {countdownText}</span>
            </span>
          </div>
        </div>

        <SummitIllustration teams={state.teams} />
      </header>

      {/* 2. LIVE LEADERBOARD STRIP */}
      <LeaderboardStrip
        rankedTeams={state.rankedTeams}
        onSelectTeam={handleSelectTeam}
      />

      {/* 3. 8 TEAM CARDS GRID */}
      <section className="teams-section" aria-label="Team scorecards">
        <div className="section-heading-row">
          <div className="section-heading">
            <Mountain size={18} className="heading-icon-cyan" aria-hidden="true" />
            <h2>SQUAD SCORECARDS</h2>
          </div>
          <span className="section-sub">
            Target = members × {formatINR(PER_PERSON_TARGET)} · ★ Star badge at ₹10,000+
          </span>
        </div>

        <div className="teams-grid">
          {state.teams.map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              isHighlighted={highlightedId === team.id}
            />
          ))}
        </div>
      </section>

      {/* 3B. SOLO CAMPAIGNER SPOTLIGHT (NOT IN ANY TEAM) */}
      {state.soloCampaigners.length > 0 && (
        <section className="solo-section" aria-label="Independent AMR campaigner">
          <div className="section-heading-row">
            <div className="section-heading">
              <User size={18} className="heading-icon-cyan" aria-hidden="true" />
              <h2>INDEPENDENT CAMPAIGNER</h2>
            </div>
            <span className="section-sub">
              AMR fundraiser outside the 8 competing squads
            </span>
          </div>

          <div className="solo-grid">
            {state.soloCampaigners.map((person) => (
              <article
                key={person.name}
                className={`solo-card ${person.hasStar ? 'solo-card-star' : ''}`}
              >
                <div className="solo-identity">
                  <span className="solo-avatar" aria-hidden="true">
                    <User size={22} strokeWidth={2.2} />
                  </span>
                  <div>
                    <div className="solo-kicker-row">
                      <span className="pixel-tag">SOLO · AMR</span>
                      <span className="solo-pill">Not in a squad</span>
                      {person.hasStar && (
                        <span
                          className="star-medal"
                          title="Reached ₹10,000+ individual milestone!"
                        >
                          <Star size={14} fill="currentColor" strokeWidth={2} />
                        </span>
                      )}
                    </div>
                    <h3 className="solo-name">
                      {person.url ? (
                        <a
                          href={person.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="solo-link"
                        >
                          <span>{person.name}</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      ) : (
                        person.name
                      )}
                    </h3>
                  </div>
                </div>

                <div className="solo-amount-box">
                  <span className="solo-amount-label">RAISED SO FAR</span>
                  <span className="solo-amount-value">
                    <CountUpNumber value={person.raised} formatter={formatINR} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 4. FOOTER */}
      <footer className="site-footer">
        <div className="footer-info">
          <p className="footer-sync-line">
            <RefreshCw size={14} aria-hidden="true" />
            <span>
              Last updated: <strong>{lastUpdatedText}</strong> · next update in{' '}
              <strong>{countdownText}</strong>
            </span>
          </p>
          <p className="footer-note">
            Data is sourced from Ketto and refreshes automatically every 30 minutes.
            {fetchError ? ' Showing last saved snapshot.' : ''}
          </p>
        </div>
      </footer>
    </>
  );
}

async function safeFetchJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default function App() {
  const [rawData, setRawData] = useState(null);
  const [rewardsBundle, setRewardsBundle] = useState(null);
  const [fetchError, setFetchError] = useState(false);

  const loadData = useCallback(async () => {
    const base = import.meta.env.BASE_URL || '/';
    const stamp = Date.now();
    try {
      const res = await fetch(`${base}data.json?t=${stamp}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setRawData(json);
      setFetchError(false);
    } catch {
      setFetchError(true);
    }

    const [manualAwards, baseline, history, ledger] = await Promise.all([
      safeFetchJson(`${base}data/manual-awards.json?t=${stamp}`),
      safeFetchJson(`${base}data/baseline.json?t=${stamp}`),
      safeFetchJson(`${base}data/history.json?t=${stamp}`),
      safeFetchJson(`${base}data/rewards-ledger.json?t=${stamp}`),
    ]);
    setRewardsBundle({ manualAwards, baseline, history, ledger });
  }, []);

  useEffect(() => {
    loadData();
    const refreshId = setInterval(loadData, REFRESH_INTERVAL_MS);
    return () => clearInterval(refreshId);
  }, [loadData]);

  return (
    <HashRouter>
      <div className="app-shell">
        <div className="starfield" aria-hidden="true">
          {STARS.map((star) => (
            <span
              key={star.id}
              className="star-dot"
              style={{
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                animationDelay: star.delay,
                animationDuration: star.duration,
              }}
            />
          ))}
        </div>

        <main className="page-container">
          <NavBar />
          <Routes>
            <Route
              path="/"
              element={<PeakChallengePage rawData={rawData} fetchError={fetchError} />}
            />
            <Route
              path="/rewards"
              element={
                <RewardsPage
                  currentData={rawData}
                  rewardsBundle={rewardsBundle}
                  fetchError={fetchError}
                />
              }
            />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
