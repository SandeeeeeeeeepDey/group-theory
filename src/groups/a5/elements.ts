import { alignPoleToHemisphere, sortByPolarClockwise } from '../../core/axisPatterns.ts';
import {
  add3,
  centroid3,
  dot3,
  IDENTITY_MAT3,
  mulMatVec3,
  normalize3,
  rotationMatrixFromAxisAngle,
  sameAxisLine,
  scale3,
} from '../../core/math3d.ts';
import { formatCycleNotation, permOrder, permSign } from '../../core/permutation.ts';
import type {
  AxisConstruction,
  AxisPatternInfo,
  Edge,
  Mat3,
  SymmetryElement,
  Vec3,
} from '../../core/types.ts';
import {
  ICOSAHEDRON_EDGES,
  ICOSAHEDRON_FACES,
  ICOSAHEDRON_FRAMES,
  ICOSAHEDRON_VERTICES,
} from './geometry.ts';

/**
 * Determine the exact permutation of the 5 orthogonal edge-midpoint frames
 * induced by a rotational symmetry matrix R of the icosahedron.
 */
function framePermutationFromMatrix(m: Mat3): number[] {
  return ICOSAHEDRON_FRAMES.map((frame) => {
    const rotatedAxis0 = mulMatVec3(m, frame.axes[0]);
    for (let j = 0; j < ICOSAHEDRON_FRAMES.length; j++) {
      const target = ICOSAHEDRON_FRAMES[j];
      if (target.axes.some((ax) => sameAxisLine(rotatedAxis0, ax))) {
        return j;
      }
    }
    throw new Error('Rotation matrix did not map an orthogonal frame to another frame.');
  });
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

interface OrderedEdgeAxis {
  axis: Vec3;
  e1: Edge;
  e2: Edge;
  m1: Vec3;
  m2: Vec3;
  frameLabel: number;
  subPatternLabel: string;
  subPatternOrder: number;
  withinSubPatternIndex: number;
  shortAxisLabel: string;
}

interface OrderedFaceAxis {
  axis: Vec3;
  f1: number;
  f2: number;
  c1: Vec3;
  c2: Vec3;
  subPatternLabel: string;
  subPatternOrder: number;
  withinSubPatternIndex: number;
  subPatternSize: number;
  shortAxisLabel: string;
}

interface OrderedVertexAxis {
  axis: Vec3;
  v1: number;
  v2: number;
  subPatternLabel: string;
  subPatternOrder: number;
  withinSubPatternIndex: number;
  shortAxisLabel: string;
}

/** Reference north-pole corner facing the viewer (Vertex 1: (0, 1, φ)). */
const NORTH_POLE: Vec3 = ICOSAHEDRON_VERTICES[0];

/**
 * Collect the 6 unique opposite-vertex axes ordered outward from Vertex 1
 * facing the viewer:
 *   • #1: the north-pole vertex axis itself
 *   • #2–#6: the 5 surrounding vertices in clockwise order from 12 o'clock
 */
function getVertexAxisPairs(): OrderedVertexAxis[] {
  const seen = new Set<string>();
  const raw: { axis: Vec3; v1: number; v2: number }[] = [];
  for (let i = 0; i < ICOSAHEDRON_VERTICES.length; i++) {
    for (let j = i + 1; j < ICOSAHEDRON_VERTICES.length; j++) {
      if (dot3(ICOSAHEDRON_VERTICES[i], ICOSAHEDRON_VERTICES[j]) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          const axis = alignPoleToHemisphere(ICOSAHEDRON_VERTICES[i], NORTH_POLE);
          const aligned = dot3(ICOSAHEDRON_VERTICES[i], axis) >= 0;
          raw.push({
            axis,
            v1: aligned ? i : j,
            v2: aligned ? j : i,
          });
        }
      }
    }
  }

  return sortByPolarClockwise(raw, NORTH_POLE, (item) => item.axis).map((item, idx) => ({
    axis: item.axis,
    v1: item.v1,
    v2: item.v2,
    subPatternLabel: 'Opposite Vertices',
    subPatternOrder: 1,
    withinSubPatternIndex: idx + 1,
    shortAxisLabel: `V${item.v1 + 1} ↔ V${item.v2 + 1}`,
  }));
}

/**
 * Collect the 10 unique opposite-face-centroid axes ordered ring-by-ring
 * clockwise around Vertex 1 facing the viewer:
 *   • #1–#5: the 5 top-cap triangles meeting at Vertex 1, clockwise
 *   • #6–#10: the 5 adjacent belt triangles directly beneath them, clockwise
 */
function getFaceAxisPairs(): OrderedFaceAxis[] {
  const centers = ICOSAHEDRON_FACES.map((f) =>
    centroid3(f.map((idx) => ICOSAHEDRON_VERTICES[idx])),
  );
  const seen = new Set<string>();
  const raw: { axis: Vec3; f1: number; f2: number; c1: Vec3; c2: Vec3 }[] = [];
  for (let i = 0; i < centers.length; i++) {
    for (let j = i + 1; j < centers.length; j++) {
      const ui = normalize3(centers[i]);
      const uj = normalize3(centers[j]);
      if (dot3(ui, uj) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          const axis = alignPoleToHemisphere(ui, NORTH_POLE);
          const aligned = dot3(ui, axis) >= 0;
          raw.push({
            axis,
            f1: aligned ? i : j,
            f2: aligned ? j : i,
            c1: aligned ? centers[i] : centers[j],
            c2: aligned ? centers[j] : centers[i],
          });
        }
      }
    }
  }

  return sortByPolarClockwise(raw, NORTH_POLE, (item) => item.axis).map((item, idx) => ({
    axis: item.axis,
    f1: item.f1,
    f2: item.f2,
    c1: item.c1,
    c2: item.c2,
    subPatternLabel: 'Opposite Faces',
    subPatternOrder: 1,
    withinSubPatternIndex: idx + 1,
    subPatternSize: 10,
    shortAxisLabel: `F${item.f1 + 1} ↔ F${item.f2 + 1}`,
  }));
}

/**
 * Collect the 15 unique opposite-edge-midpoint axes ordered ring-by-ring
 * clockwise around Vertex 1 facing the viewer:
 *   • #1–#5: the 5 spoke edges radiating from Vertex 1, clockwise
 *   • #6–#10: the 5 top-pentagon rim edges, clockwise
 *   • #11–#15: the 5 equatorial edges, clockwise
 */
function getEdgeAxisPairs(): OrderedEdgeAxis[] {
  const mids = ICOSAHEDRON_EDGES.map(([a, b]) =>
    scale3(add3(ICOSAHEDRON_VERTICES[a], ICOSAHEDRON_VERTICES[b]), 0.5),
  );
  const seen = new Set<string>();
  const raw: { axis: Vec3; e1: Edge; e2: Edge; m1: Vec3; m2: Vec3 }[] = [];
  for (let i = 0; i < mids.length; i++) {
    for (let j = i + 1; j < mids.length; j++) {
      const ui = normalize3(mids[i]);
      const uj = normalize3(mids[j]);
      if (dot3(ui, uj) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          const axis = alignPoleToHemisphere(ui, NORTH_POLE);
          const aligned = dot3(ui, axis) >= 0;
          raw.push({
            axis,
            e1: aligned ? ICOSAHEDRON_EDGES[i] : ICOSAHEDRON_EDGES[j],
            e2: aligned ? ICOSAHEDRON_EDGES[j] : ICOSAHEDRON_EDGES[i],
            m1: aligned ? mids[i] : mids[j],
            m2: aligned ? mids[j] : mids[i],
          });
        }
      }
    }
  }

  return sortByPolarClockwise(raw, NORTH_POLE, (item) => item.axis).map((item, idx) => {
    const owner = ICOSAHEDRON_FRAMES.find((fr) =>
      fr.axes.some((ax) => sameAxisLine(ax, item.axis)),
    );
    const frameLabel = owner?.label ?? 1;
    return {
      ...item,
      frameLabel,
      subPatternLabel: 'Opposite Edges',
      subPatternOrder: 1,
      withinSubPatternIndex: idx + 1,
      shortAxisLabel: `E${item.e1[0] + 1}–${item.e1[1] + 1}`,
    };
  });
}

function makeElement(
  matrix: Mat3,
  axis: Vec3,
  angleRad: number,
  angleLabel: string,
  conjugacyClass: string,
  summary: string,
  axisConstruction: AxisConstruction,
  pattern: AxisPatternInfo,
): SymmetryElement {
  const permutation = framePermutationFromMatrix(matrix);
  if (permSign(permutation) !== 1) {
    throw new Error(`Expected even permutation for A5 element, got ${formatCycleNotation(permutation)}`);
  }
  const cycleNotation = formatCycleNotation(permutation);
  const order = permOrder(permutation);

  return {
    id: cycleNotation,
    cycleNotation,
    permutation,
    matrix,
    axis: normalize3(axis),
    angleRad,
    angleLabel,
    order,
    conjugacyClass,
    summary,
    axisConstruction,
    pattern,
  };
}

/**
 * Build all 60 rotational symmetries of the regular icosahedron (A₅).
 *
 * Structure of A₅:
 *   •  1 identity element: e
 *   • 15 order-2 rotations: 180° about 15 opposite-edge-midpoint axes
 *   • 20 order-3 rotations: ±120° about 10 opposite-face-centroid axes
 *   • 24 order-5 rotations: ±72°, ±144° about 6 opposite-vertex axes
 */
export function buildA5Elements(): SymmetryElement[] {
  const elements: SymmetryElement[] = [];

  // 1. Identity
  elements.push(
    makeElement(
      IDENTITY_MAT3,
      [0, 0, 1],
      0,
      '0°',
      'Identity {e}',
      'Leaves all 12 vertices, 30 edges, 20 faces, and all 5 orthogonal frames fixed.',
      {
        kind: 'identity',
        label: 'No rotation axis',
        description:
          'The identity symmetry applies a 0° rotation, leaving every vertex and all 5 orthogonal frames unchanged.',
        anchorPoints: [],
      },
      {
        axisId: 'a5-identity',
        familyIndex: 1,
        familyTotal: 1,
        subPatternLabel: 'Identity',
        subPatternOrder: 1,
        withinSubPatternIndex: 1,
        subPatternSize: 1,
        pole: [0, 1, 0],
        shortAxisLabel: 'e',
        angleOrder: 0,
      },
    ),
  );

  // 2. Fifteen 180° rotations about opposite-edge-midpoint axes (5 orthogonal frames × 3)
  const edgePairs = getEdgeAxisPairs();
  for (let i = 0; i < edgePairs.length; i++) {
    const entry = edgePairs[i];
    const { axis, e1, e2, m1, m2 } = entry;
    const matrix = rotationMatrixFromAxisAngle(axis, Math.PI);
    const ownerNote = ` This axis belongs to orthogonal Frame #${entry.frameLabel}, so the half-turn fixes Frame #${entry.frameLabel} and swaps the other four frames in two pairs.`;

    elements.push(
      makeElement(
        matrix,
        axis,
        Math.PI,
        '180°',
        'Double transpositions (2,2)',
        `Order-2 half-turn about ${entry.subPatternLabel} (${entry.shortAxisLabel}).`,
        {
          kind: 'edge-midpoint',
          label: 'Opposite Edge Midpoints',
          description: `Connects the midpoint of edge ${e1[0] + 1}–${e1[1] + 1} to the midpoint of its antipodal parallel edge ${e2[0] + 1}–${e2[1] + 1}.${ownerNote}`,
          anchorPoints: [m1, m2],
          highlightEdges: [e1, e2],
        },
        {
          axisId: `a5-edge-${i + 1}`,
          familyIndex: i + 1,
          familyTotal: 15,
          subPatternLabel: entry.subPatternLabel,
          subPatternOrder: entry.subPatternOrder,
          withinSubPatternIndex: entry.withinSubPatternIndex,
          subPatternSize: 3,
          pole: axis,
          shortAxisLabel: entry.shortAxisLabel,
          angleOrder: 0,
        },
      ),
    );
  }

  // 3. Twenty ±120° rotations about opposite-face-centroid axes (4 cube diagonals + 6 plane pairs)
  const facePairs = getFaceAxisPairs();
  for (let i = 0; i < facePairs.length; i++) {
    const entry = facePairs[i];
    const { axis, f1, f2, c1, c2 } = entry;
    const angleSpecs = [
      { dir: 1 as const, angleOrder: 0, angleLabel: '+120°' },
      { dir: -1 as const, angleOrder: 1, angleLabel: '−120°' },
    ];
    for (const { dir, angleOrder, angleLabel } of angleSpecs) {
      const signedAngle = (dir * 2 * Math.PI) / 3;
      const matrix = rotationMatrixFromAxisAngle(axis, signedAngle);

      elements.push(
        makeElement(
          matrix,
          axis,
          Math.abs(signedAngle),
          angleLabel,
          '3-cycles (3)',
          `Order-3 rotation (${angleLabel}) about ${entry.subPatternLabel} — ${entry.shortAxisLabel}.`,
          {
            kind: 'face-to-face',
            label: 'Opposite Face Centroids',
            description: `Passes through the centroids (barycenters) of two antipodal equilateral triangular faces. Rotating by ${angleLabel} maps each face onto itself while cycling three of the 5 orthogonal frames.`,
            anchorPoints: [c1, c2],
            highlightFaces: [f1, f2],
          },
          {
            axisId: `a5-face-${i + 1}`,
            familyIndex: i + 1,
            familyTotal: 10,
            subPatternLabel: entry.subPatternLabel,
            subPatternOrder: entry.subPatternOrder,
            withinSubPatternIndex: entry.withinSubPatternIndex,
            subPatternSize: entry.subPatternSize,
            pole: axis,
            shortAxisLabel: entry.shortAxisLabel,
            angleOrder,
          },
        ),
      );
    }
  }

  // 4. Twenty-four ±72° / ±144° rotations about opposite-vertex axes (3 golden rectangles × 2)
  const vertexPairs = getVertexAxisPairs();
  for (let i = 0; i < vertexPairs.length; i++) {
    const entry = vertexPairs[i];
    const { axis, v1, v2 } = entry;
    // Order monotonically in cyclic C₅ power order: g¹ (+72°), g² (+144°), g³ (−144°), g⁴ (−72°)
    const angleSpecs = [
      { k: 1 as const, angleOrder: 0, angleLabel: '+72°', conjClass: '5-cycles (72° class)' },
      { k: 2 as const, angleOrder: 1, angleLabel: '+144°', conjClass: '5-cycles (144° class)' },
      { k: -2 as const, angleOrder: 2, angleLabel: '−144°', conjClass: '5-cycles (144° class)' },
      { k: -1 as const, angleOrder: 3, angleLabel: '−72°', conjClass: '5-cycles (72° class)' },
    ];
    for (const { k, angleOrder, angleLabel, conjClass } of angleSpecs) {
      const signedAngle = (k * 2 * Math.PI) / 5;
      const matrix = rotationMatrixFromAxisAngle(axis, signedAngle);

      elements.push(
        makeElement(
          matrix,
          axis,
          Math.abs(signedAngle),
          angleLabel,
          conjClass,
          `Order-5 rotation (${angleLabel}) about ${entry.subPatternLabel} — ${entry.shortAxisLabel}.`,
          {
            kind: 'vertex-to-vertex',
            label: 'Opposite Vertices (5-fold)',
            description: `Connects antipodal vertices ${v1 + 1} and ${v2 + 1}, each shared by 5 triangular faces forming a regular pentagon around the axis. Rotating by ${angleLabel} cycles all 5 orthogonal edge frames in a single 5-cycle.`,
            anchorPoints: [ICOSAHEDRON_VERTICES[v1], ICOSAHEDRON_VERTICES[v2]],
            highlightVertices: [v1, v2],
          },
          {
            axisId: `a5-vertex-${i + 1}`,
            familyIndex: i + 1,
            familyTotal: 6,
            subPatternLabel: entry.subPatternLabel,
            subPatternOrder: entry.subPatternOrder,
            withinSubPatternIndex: entry.withinSubPatternIndex,
            subPatternSize: 2,
            pole: axis,
            shortAxisLabel: entry.shortAxisLabel,
            angleOrder,
          },
        ),
      );
    }
  }

  return elements;
}

export const A5_ELEMENTS: readonly SymmetryElement[] = buildA5Elements();

