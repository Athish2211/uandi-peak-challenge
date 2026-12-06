import {
  Compass,
  Feather,
  Flame,
  Mountain,
  Rocket,
  Shield,
  Snowflake,
  Zap,
} from 'lucide-react';

const ICON_MAP = {
  hawk: Feather,
  flame: Flame,
  bolt: Zap,
  shield: Shield,
  compass: Compass,
  mountain: Mountain,
  snowflake: Snowflake,
  rocket: Rocket,
};

export default function TeamMascot({ mascot, color, size = 22 }) {
  const Icon = ICON_MAP[mascot] || Mountain;
  return (
    <span
      className="team-mascot"
      style={{
        '--team-color': color,
      }}
      aria-hidden="true"
    >
      <Icon size={size} strokeWidth={2.2} />
    </span>
  );
}
