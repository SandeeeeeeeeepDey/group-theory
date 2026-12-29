/**
 * Configurable visual themes for the A4 & A5 Symmetry Visualizer.
 *
 * Teammates can tune colors, lighting, typography, and motion timing here—or add
 * an entirely new theme entry to `THEMES`—without touching any group math.
 */

export type ThemeId = '3b1b' | 'sketchbook';

export type AxisKind =
  | 'identity'
  | 'vertex-to-face'
  | 'edge-midpoint'
  | 'vertex-to-vertex'
  | 'face-to-face';

export interface ThemeConfig {
  id: ThemeId;
  label: string;
  colors: {
    solidFill: string;
    solidEmissive: string;
    solidOpacity: number;
    solidWire: string;
    solidWireOpacity: number;
    ghostWire: string;
    ghostWireOpacity: number;
    vertexColor: string;
    vertexEmissive: string;
    vertexEmissiveIntensity: number;
    labelBg: string;
    labelText: string;
    labelBorder: string;
    anchorHighlight: string;
    anchorHaloOpacity: number;
    eqRingColor: string;
    eqRingOpacity: number;
    ambientLight: string;
    ambientIntensity: number;
    keyLight: string;
    keyIntensity: number;
    rimLight: string;
    rimIntensity: number;
    axisGlowOpacity: number;
    faceHighlightOpacity: number;
    familyAxisOpacity: number;
    familyAxisSubpatternOpacity: number;
    patternPathOpacity: number;
    patternBadgeBg: string;
    patternBadgeText: string;
    motionRingOpacity: number;
  };
  axisColors: Record<AxisKind, string>;
  motion: {
    /** Duration (ms) for animating from identity to a target symmetry element */
    rotationDurationMs: number;
    /** Duration (ms) for the in-place orbital bead sweep in Fixed mode */
    fixedSweepDurationMs: number;
    /** Pause (ms) between steps when auto-playing through a subgroup */
    autoplayPauseMs: number;
    /** Gentle idle float/tilt disabled by default for mathematical precision */
    autoOrbitSpeed: number;
  };
}

const SHARED_MOTION = {
  rotationDurationMs: 1150,
  fixedSweepDurationMs: 900,
  autoplayPauseMs: 900,
  autoOrbitSpeed: 0.12,
} as const;

export const THEMES: Record<ThemeId, ThemeConfig> = {
  '3b1b': {
    id: '3b1b',
    label: '3B1B Dark',
    colors: {
      solidFill: '#1b2b44',
      solidEmissive: '#0c1828',
      solidOpacity: 0.56,
      solidWire: '#58C4DD',
      solidWireOpacity: 0.9,
      ghostWire: '#8aa2c8',
      ghostWireOpacity: 0.22,
      vertexColor: '#eef6ff',
      vertexEmissive: '#58c4dd',
      vertexEmissiveIntensity: 0.35,
      labelBg: 'rgba(11, 14, 20, 0.92)',
      labelText: '#eef2f9',
      labelBorder: '#58C4DD',
      anchorHighlight: '#F4D03F',
      anchorHaloOpacity: 0.24,
      eqRingColor: '#58c4dd',
      eqRingOpacity: 0.11,
      ambientLight: '#b8d0f0',
      ambientIntensity: 0.85,
      keyLight: '#eef6ff',
      keyIntensity: 1.35,
      rimLight: '#58c4dd',
      rimIntensity: 0.7,
      axisGlowOpacity: 0.16,
      faceHighlightOpacity: 0.34,
      familyAxisOpacity: 0.18,
      familyAxisSubpatternOpacity: 0.44,
      patternPathOpacity: 0.34,
      patternBadgeBg: 'rgba(11, 14, 20, 0.9)',
      patternBadgeText: '#eef2f9',
      motionRingOpacity: 0.42,
    },
    axisColors: {
      identity: '#9A72AC',
      'vertex-to-face': '#58C4DD',
      'edge-midpoint': '#FC6255',
      'vertex-to-vertex': '#83C167',
      'face-to-face': '#F4D03F',
    },
    motion: SHARED_MOTION,
  },
  sketchbook: {
    id: 'sketchbook',
    label: 'Sketchbook',
    colors: {
      solidFill: '#fff4dc',
      solidEmissive: '#f0dfbd',
      solidOpacity: 0.42,
      solidWire: '#23211e',
      solidWireOpacity: 0.92,
      ghostWire: '#8c7e6a',
      ghostWireOpacity: 0.34,
      vertexColor: '#2d6fa3',
      vertexEmissive: '#1e5f8f',
      vertexEmissiveIntensity: 0.12,
      labelBg: 'rgba(253, 248, 236, 0.96)',
      labelText: '#23211e',
      labelBorder: '#23211e',
      anchorHighlight: '#e89b1c',
      anchorHaloOpacity: 0.28,
      eqRingColor: '#8c7e6a',
      eqRingOpacity: 0.22,
      ambientLight: '#fff8ec',
      ambientIntensity: 1.15,
      keyLight: '#fffdf7',
      keyIntensity: 0.9,
      rimLight: '#f2c078',
      rimIntensity: 0.55,
      axisGlowOpacity: 0.18,
      faceHighlightOpacity: 0.38,
      familyAxisOpacity: 0.22,
      familyAxisSubpatternOpacity: 0.5,
      patternPathOpacity: 0.38,
      patternBadgeBg: 'rgba(255, 251, 240, 0.96)',
      patternBadgeText: '#23211e',
      motionRingOpacity: 0.48,
    },
    axisColors: {
      identity: '#7b4b94',       // Plum ink
      'vertex-to-face': '#1e78b4', // Cerulean fountain pen
      'edge-midpoint': '#d94b3d',  // Vermilion marker
      'vertex-to-vertex': '#2f8f5b', // Botanical green marker
      'face-to-face': '#d99100',   // Ochre highlighter
    },
    motion: SHARED_MOTION,
  },
};

export const THEME_LIST: readonly ThemeConfig[] = [THEMES['3b1b'], THEMES.sketchbook];

/** Default theme kept for backward-compatible static imports. */
export const THEME: ThemeConfig = THEMES['3b1b'];

/** Pick dark or light ink with highest contrast against a 6-digit hex fill color. */
export function contrastingInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0b0e14';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.52 ? '#11151d' : '#fffdf7';
}
