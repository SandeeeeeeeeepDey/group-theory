/**
 * 3Blue1Brown-inspired mathematical visualization theme configuration.
 *
 * Teammates can tune colors, lighting, typography, and motion timing here
 * without touching any group math or 3D rendering code.
 */
export const THEME = {
  colors: {
    background: '#0b0e14',
    backgroundGlow: '#131926',
    surface: '#111620',
    surfaceElevated: '#171d2a',
    border: 'rgba(130, 160, 210, 0.16)',
    borderStrong: 'rgba(88, 196, 221, 0.42)',
    textPrimary: '#eef2f9',
    textSecondary: '#9aa8c0',
    textMuted: '#6a7890',

    // Classic 3B1B mathematical accent palette
    cyan: '#58C4DD',      // Vertex-related axes / primary highlights
    gold: '#F4D03F',      // Face-centroid axes / order-3 rotations
    coral: '#FC6255',     // Edge-midpoint axes / order-2 rotations
    emerald: '#83C167',   // Order-5 / icosahedral highlights / verified states
    violet: '#9A72AC',    // Identity / subgroup frames / secondary overlays

    // 3D solid materials
    solidFill: '#182438',
    solidWire: '#58C4DD',
    solidWireDim: 'rgba(88, 196, 221, 0.25)',
    anchorHighlight: '#F4D03F',
  },
  axisColors: {
    identity: '#9A72AC',
    'vertex-to-face': '#58C4DD',
    'edge-midpoint': '#FC6255',
    'vertex-to-vertex': '#83C167',
    'face-to-face': '#F4D03F',
  },
  motion: {
    /** Duration (ms) for animating from identity to a target symmetry element */
    rotationDurationMs: 1150,
    /** Pause (ms) between steps when auto-playing through a subgroup */
    autoplayPauseMs: 900,
    /** Gentle idle float/tilt disabled by default for mathematical precision */
    autoOrbitSpeed: 0.12,
  },
} as const;

export type AxisKind = keyof typeof THEME.axisColors;

