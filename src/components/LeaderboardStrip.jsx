import { Crown, Medal, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatINR } from '../utils/format.js';

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="rank-badge rank-gold" title="1st Place">
        <Crown size={14} strokeWidth={2.5} />
        <span>#1</span>
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="rank-badge rank-silver" title="2nd Place">
        <Medal size={14} strokeWidth={2.4} />
        <span>#2</span>
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="rank-badge rank-bronze" title="3rd Place">
        <Medal size={14} strokeWidth={2.4} />
        <span>#3</span>
      </span>
    );
  }
  return <span className="rank-badge rank-default">#{rank}</span>;
}

export default function LeaderboardStrip({ rankedTeams, onSelectTeam }) {
  return (
    <section className="leaderboard-section" aria-label="Live team standings">
      <div className="section-heading-row">
        <div className="section-heading">
          <Trophy size={18} className="heading-icon-gold" aria-hidden="true" />
          <h2>LIVE LEADERBOARD</h2>
        </div>
        <span className="section-sub">Ranked by % of team target reached</span>
      </div>

      <div className="leaderboard-strip" role="list">
        {rankedTeams.map((team) => {
          const pctLabel = `${Math.round(team.displayPercent)}%`;
          return (
            <motion.button
              key={team.id}
              type="button"
              layout
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className={`lb-chip ${team.rank === 1 ? 'lb-chip-leader' : ''}`}
              style={{
                '--team-color': team.color,
                '--team-glow': team.glow,
              }}
              onClick={() => onSelectTeam?.(team.id)}
              role="listitem"
              aria-label={`Rank ${team.rank}: Team ${team.number} ${team.name}, ${pctLabel} reached, ${formatINR(team.raised)} raised`}
            >
              <div className="lb-chip-top">
                <RankBadge rank={team.rank} />
                <span className="lb-pct">{pctLabel}</span>
              </div>
              <div className="lb-team-name">
                <span className="lb-dot" aria-hidden="true" />
                <span>
                  T{team.number} · {team.name}
                </span>
              </div>
              <div className="lb-raised">
                {formatINR(team.raised)}
                <span className="lb-target"> / {formatINR(team.target)}</span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
