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
import type { AxisConstruction, Edge, Mat3, SymmetryElement, Vec3 } from '../../core/types.ts';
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

/**
 * Collect the 6 unique opposite-vertex axis pairs.
 */
function getVertexAxisPairs(): { axis: Vec3; v1: number; v2: number }[] {
  const seen = new Set<string>();
  const pairs: { axis: Vec3; v1: number; v2: number }[] = [];
  for (let i = 0; i < ICOSAHEDRON_VERTICES.length; i++) {
    for (let j = i + 1; j < ICOSAHEDRON_VERTICES.length; j++) {
      if (dot3(ICOSAHEDRON_VERTICES[i], ICOSAHEDRON_VERTICES[j]) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          pairs.push({
            axis: normalize3(ICOSAHEDRON_VERTICES[i]),
            v1: i,
            v2: j,
          });
        }
      }
    }
  }
  return pairs;
}

/**
 * Collect the 10 unique opposite-face-centroid axis pairs.
 */
function getFaceAxisPairs(): { axis: Vec3; f1: number; f2: number; c1: Vec3; c2: Vec3 }[] {
  const centers = ICOSAHEDRON_FACES.map((f) =>
    centroid3(f.map((idx) => ICOSAHEDRON_VERTICES[idx])),
  );
  const seen = new Set<string>();
  const pairs: { axis: Vec3; f1: number; f2: number; c1: Vec3; c2: Vec3 }[] = [];
  for (let i = 0; i < centers.length; i++) {
    for (let j = i + 1; j < centers.length; j++) {
      const ui = normalize3(centers[i]);
      const uj = normalize3(centers[j]);
      if (dot3(ui, uj) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          pairs.push({
            axis: ui,
            f1: i,
            f2: j,
            c1: centers[i],
            c2: centers[j],
          });
        }
      }
    }
  }
  return pairs;
}

/**
 * Collect the 15 unique opposite-edge-midpoint axis pairs.
 */
function getEdgeAxisPairs(): { axis: Vec3; e1: Edge; e2: Edge; m1: Vec3; m2: Vec3 }[] {
  const mids = ICOSAHEDRON_EDGES.map(([a, b]) =>
    scale3(add3(ICOSAHEDRON_VERTICES[a], ICOSAHEDRON_VERTICES[b]), 0.5),
  );
  const seen = new Set<string>();
  const pairs: { axis: Vec3; e1: Edge; e2: Edge; m1: Vec3; m2: Vec3 }[] = [];
  for (let i = 0; i < mids.length; i++) {
    for (let j = i + 1; j < mids.length; j++) {
      const ui = normalize3(mids[i]);
      const uj = normalize3(mids[j]);
      if (dot3(ui, uj) < -0.999) {
        const k = pairKey(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          pairs.push({
            axis: ui,
            e1: ICOSAHEDRON_EDGES[i],
            e2: ICOSAHEDRON_EDGES[j],
            m1: mids[i],
            m2: mids[j],
          });
        }
      }
    }
  }
  return pairs;
}

function makeElement(
  matrix: Mat3,
  axis: Vec3,
  angleRad: number,
  angleLabel: string,
  conjugacyClass: string,
  summary: string,
  axisConstruction: AxisConstruction,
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
    ),
  );

  // 2. Fifteen 180° rotations about opposite-edge-midpoint axes
  const edgePairs = getEdgeAxisPairs();
  for (let i = 0; i < edgePairs.length; i++) {
    const { axis, e1, e2, m1, m2 } = edgePairs[i];
    const matrix = rotationMatrixFromAxisAngle(axis, Math.PI);
    const frameOwner = ICOSAHEDRON_FRAMES.find((fr) =>
      fr.axes.some((ax) => sameAxisLine(ax, axis)),
    );
    const ownerNote = frameOwner
      ? ` This axis belongs to orthogonal Frame #${frameOwner.label}, so the half-turn fixes Frame #${frameOwner.label} and swaps the other four frames in two pairs.`
      : '';

    elements.push(
      makeElement(
        matrix,
        axis,
        Math.PI,
        '180°',
        'Double transpositions (2,2)',
        `Order-2 half-turn about opposite-edge axis #${i + 1}.`,
        {
          kind: 'edge-midpoint',
          label: 'Opposite Edge Midpoints',
          description: `Connects the midpoint of edge ${e1[0] + 1}–${e1[1] + 1} to the midpoint of its antipodal parallel edge ${e2[0] + 1}–${e2[1] + 1}.${ownerNote}`,
          anchorPoints: [m1, m2],
          highlightEdges: [e1, e2],
        },
      ),
    );
  }

  // 3. Twenty ±120° rotations about opposite-face-centroid axes
  const facePairs = getFaceAxisPairs();
  for (let i = 0; i < facePairs.length; i++) {
    const { axis, f1, f2, c1, c2 } = facePairs[i];
    for (const dir of [1, -1] as const) {
      const signedAngle = (dir * 2 * Math.PI) / 3;
      const matrix = rotationMatrixFromAxisAngle(axis, signedAngle);
      const angleLabel = dir === 1 ? '+120°' : '−120°';

      elements.push(
        makeElement(
          matrix,
          axis,
          Math.abs(signedAngle),
          angleLabel,
          '3-cycles (3)',
          `Order-3 rotation (${angleLabel}) about opposite-face axis #${i + 1}.`,
          {
            kind: 'face-to-face',
            label: 'Opposite Face Centroids',
            description: `Passes through the centroids (barycenters) of two antipodal equilateral triangular faces. Rotating by ${angleLabel} maps each face onto itself while cycling three of the 5 orthogonal frames.`,
            anchorPoints: [c1, c2],
            highlightFaces: [f1, f2],
          },
        ),
      );
    }
  }

  // 4. Twenty-four ±72° / ±144° rotations about opposite-vertex axes
  const vertexPairs = getVertexAxisPairs();
  for (let i = 0; i < vertexPairs.length; i++) {
    const { axis, v1, v2 } = vertexPairs[i];
    for (const k of [1, 2, -1, -2] as const) {
      const signedAngle = (k * 2 * Math.PI) / 5;
      const matrix = rotationMatrixFromAxisAngle(axis, signedAngle);
      const angleDeg = k * 72;
      const angleLabel = angleDeg > 0 ? `+${angleDeg}°` : `${angleDeg}°`;
      const conjClass =
        Math.abs(k) === 1 ? '5-cycles (72° class)' : '5-cycles (144° class)';

      elements.push(
        makeElement(
          matrix,
          axis,
          Math.abs(signedAngle),
          angleLabel,
          conjClass,
          `Order-5 rotation (${angleLabel}) about opposite-vertex axis #${i + 1}.`,
          {
            kind: 'vertex-to-vertex',
            label: 'Opposite Vertices (5-fold)',
            description: `Connects antipodal vertices ${v1 + 1} and ${v2 + 1}, each shared by 5 triangular faces forming a regular pentagon around the axis. Rotating by ${angleLabel} cycles all 5 orthogonal edge frames in a single 5-cycle.`,
            anchorPoints: [ICOSAHEDRON_VERTICES[v1], ICOSAHEDRON_VERTICES[v2]],
            highlightVertices: [v1, v2],
          },
        ),
      );
    }
  }

  return elements;
}

export const A5_ELEMENTS: readonly SymmetryElement[] = buildA5Elements();

