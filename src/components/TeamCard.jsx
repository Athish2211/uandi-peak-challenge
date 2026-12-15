import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Crown, ExternalLink, Sparkles, Star } from 'lucide-react';
import CountUpNumber from './CountUpNumber.jsx';
import TeamMascot from './TeamMascot.jsx';
import { formatINR } from '../utils/format.js';

export default function TeamCard({ team, isHighlighted }) {
  const firedRef = useRef(false);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!team.goalReached || firedRef.current) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    firedRef.current = true;
    if (prefersReduced) return;

    const rect = cardRef.current?.getBoundingClientRect();
    const originX = rect
      ? (rect.left + rect.width / 2) / window.innerWidth
      : 0.5;
    const originY = rect
      ? Math.max(0.15, Math.min(0.85, (rect.top + 80) / window.innerHeight))
      : 0.5;

    confetti({
      particleCount: 55,
      spread: 65,
      origin: { x: originX, y: originY },
      colors: [team.color, '#FBBF24', '#FFFFFF'],
      disableForReducedMotion: true,
    });
  }, [team.goalReached, team.color]);

  const pctRounded = Math.round(team.displayPercent);

  return (
    <motion.article
      id={team.id}
      ref={cardRef}
      layout
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className={`team-card ${team.rank === 1 ? 'team-card-leader' : ''} ${
        team.goalReached ? 'team-card-goal' : ''
      } ${isHighlighted ? 'team-card-highlight' : ''}`}
      style={{
        '--team-color': team.color,
        '--team-glow': team.glow,
      }}
    >
      <div className="team-card-header">
        <div className="team-identity">
          <TeamMascot mascot={team.mascot} color={team.color} />
          <div>
            <div className="team-kicker-row">
              <span className="pixel-tag">TEAM {String(team.number).padStart(2, '0')}</span>
              <span className={`rank-pill rank-pill-${team.rank <= 3 ? team.rank : 'other'}`}>
                {team.rank === 1 && <Crown size={12} aria-hidden="true" />}
                #{team.rank}
              </span>
            </div>
            <h3 className="team-name">{team.name}</h3>
          </div>
        </div>

        <span className={`tier-badge ${team.tier.className}`}>
          <span aria-hidden="true">{team.tier.icon}</span>
          <span>{team.tier.label}</span>
        </span>
      </div>

      {team.goalReached && (
        <div className="goal-reached-banner" role="status">
          <Sparkles size={15} aria-hidden="true" />
          <span>GOAL REACHED!</span>
        </div>
      )}

      <div className="team-stats">
        <div className="team-amounts">
          <span className="team-raised">
            <CountUpNumber value={team.raised} formatter={formatINR} />
          </span>
          <span className="team-target-text">
            of {formatINR(team.target)}
          </span>
        </div>
        <span className="team-pct-badge">{pctRounded}%</span>
      </div>

      <div
        className="xp-bar-track"
        role="progressbar"
        aria-label={`Team ${team.number} ${team.name} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pctRounded}
      >
        <div
          className="xp-bar-fill"
          style={{ width: `${team.displayPercent}%` }}
        >
          <span className="xp-bar-shine" aria-hidden="true" />
        </div>
      </div>

      <div className="team-submeta">
        <span>{team.memberCount} campaigners</span>
        <span>
          {team.goalReached
            ? `+${formatINR(team.raised - team.target)} over goal`
            : `${formatINR(team.remaining)} to go`}
        </span>
      </div>

      <ul className="member-list" aria-label={`Team ${team.number} members`}>
        {team.members.map((member) => (
          <li
            key={member.name}
            className={`member-row ${member.hasStar ? 'member-row-star' : ''} ${
              member.raised === 0 ? 'member-row-zero' : ''
            }`}
          >
            <div className="member-name-wrap">
              {member.hasStar ? (
                <span
                  className="star-medal"
                  title="Reached ₹10,000+ individual milestone!"
                  aria-label="₹10,000+ milestone star"
                >
                  <Star size={14} fill="currentColor" strokeWidth={2} />
                </span>
              ) : (
                <span className="member-bullet" aria-hidden="true" />
              )}

              {member.url ? (
                <a
                  href={member.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="member-link"
                  title={`Open ${member.kettoName || member.name}'s Ketto fundraiser`}
                >
                  <span>{member.name}</span>
                  <ExternalLink size={11} className="member-ext-icon" aria-hidden="true" />
                </a>
              ) : (
                <span className="member-name">{member.name}</span>
              )}
            </div>

            <span className="member-raised">{formatINR(member.raised)}</span>
          </li>
        ))}
      </ul>
    </motion.article>
  );
}
