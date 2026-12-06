import { formatINR } from '../utils/format.js';

export default function SummitIllustration({ teams }) {
  // Trail path coordinates from Base Camp (x: 44, y: 142) to Summit (x: 716, y: 34)
  const getPointOnRidge = (pct) => {
    const t = Math.max(0, Math.min(100, pct)) / 100;
    const x = 44 + t * 672;
    const baseLine = 142 - t * 108;
    const ridgeWave = Math.sin(t * Math.PI * 3) * 4 * (1 - t);
    const y = baseLine + ridgeWave;
    return { x, y };
  };

  // Spread nearby flags horizontally and across distinct pole heights so labels never overlap
  const sortedForSpread = [...teams].sort((a, b) => a.displayPercent - b.displayPercent);
  const placed = [];

  for (const team of sortedForSpread) {
    const pt = getPointOnRidge(team.displayPercent);
    const nearbyCount = placed.filter((p) => Math.abs(p.x - pt.x) < 34).length;
    const xShift = nearbyCount * 14;
    const poleHeight = 18 + (nearbyCount % 4) * 15;
    placed.push({
      team,
      x: Math.min(736, pt.x + xShift),
      y: pt.y,
      poleHeight,
    });
  }

  return (
    <div className="summit-viz" aria-label="Summit elevation map showing team progress up the mountain">
      <div className="summit-viz-header">
        <span className="pixel-tag">BASE CAMP 0%</span>
        <span className="summit-viz-title">SUMMIT ASCENT TRAIL</span>
        <span className="pixel-tag peak-tag">PEAK 100%</span>
      </div>
      <svg
        viewBox="0 0 780 165"
        className="summit-svg"
        role="img"
        aria-label="Mountain silhouette with 8 team flags climbing toward the peak"
      >
        <defs>
          <linearGradient id="mountainGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#312e81" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#1e1b4b" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#090d1f" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="ridgeGlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>

        {/* Distant background peaks */}
        <path
          d="M0 165 L110 100 L205 128 L345 68 L465 106 L600 58 L780 124 L780 165 Z"
          fill="#15193b"
          opacity="0.65"
        />

        {/* Main climbable mountain ridge */}
        <path
          d="M0 165 L0 148 L44 142 L195 122 L320 102 L460 78 L590 58 L716 34 L780 80 L780 165 Z"
          fill="url(#mountainGrad)"
        />

        {/* Snow cap at summit */}
        <path
          d="M716 34 L682 50 L700 48 L716 58 L731 48 L748 53 Z"
          fill="#e2e8f0"
          opacity="0.9"
        />

        {/* Glowing ascent trail line */}
        <path
          d="M44 142 Q 210 120, 380 92 T 716 34"
          fill="none"
          stroke="url(#ridgeGlow)"
          strokeWidth="2.5"
          strokeDasharray="6 5"
          opacity="0.72"
        />

        {/* Summit beacon flag */}
        <g transform="translate(716, 34)">
          <line x1="0" y1="0" x2="0" y2="-22" stroke="#FBBF24" strokeWidth="2" />
          <polygon points="0,-22 16,-16 0,-10" fill="#FBBF24" />
          <circle cx="0" cy="0" r="3.5" fill="#FBBF24" />
        </g>

        {/* Team flags along the trail */}
        {placed.map(({ team, x, y, poleHeight }) => (
          <g key={team.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
            <title>
              {`Team ${team.number} (${team.name}): ${Math.round(team.displayPercent)}% — ${formatINR(team.raised)}`}
            </title>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2={-poleHeight}
              stroke={team.color}
              strokeWidth="2"
            />
            <rect
              x="0"
              y={-poleHeight}
              width="21"
              height="13"
              rx="3"
              fill={team.color}
            />
            <text
              x="10.5"
              y={-poleHeight + 9.5}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="800"
              fill="#070a17"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              T{team.number}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
