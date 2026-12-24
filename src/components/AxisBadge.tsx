import type { AxisKind, ThemeConfig } from '../config/theme.ts';

interface AxisBadgeProps {
  kind: AxisKind;
  label: string;
  theme: ThemeConfig;
}

export function AxisBadge({ kind, label, theme }: AxisBadgeProps) {
  const color = theme.axisColors[kind];
  return (
    <span className="axis-badge" style={{ color, backgroundColor: `${color}1f` }}>
      <span className="axis-badge-dot" />
      {label}
    </span>
  );
}
