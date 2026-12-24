import { THEME, type AxisKind } from '../config/theme.ts';

interface AxisBadgeProps {
  kind: AxisKind;
  label: string;
}

export function AxisBadge({ kind, label }: AxisBadgeProps) {
  const color = THEME.axisColors[kind];
  return (
    <span className="axis-badge" style={{ color, backgroundColor: `${color}1a` }}>
      <span className="axis-badge-dot" />
      {label}
    </span>
  );
}

