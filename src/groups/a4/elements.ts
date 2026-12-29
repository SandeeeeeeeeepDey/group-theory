import { alignPoleToHemisphere, sortByPolarClockwise } from '../../core/axisPatterns.ts';
import {
  centroid3,
  dot3,
  IDENTITY_MAT3,
  mulMatVec3,
  normalize3,
  rotationMatrixFromAxisAngle,
  scale3,
} from '../../core/math3d.ts';
import {
  formatCycleNotation,
  permOrder,
  permSign,
} from '../../core/permutation.ts';
import type {
  AxisConstruction,
  AxisPatternInfo,
  Edge,
  Mat3,
  SymmetryElement,
  Vec3,
} from '../../core/types.ts';
import { TETRAHEDRON_FACES, TETRAHEDRON_VERTICES } from './geometry.ts';

/**
 * Determine the exact vertex permutation induced by a 3×3 rotation matrix
 * acting on the 4 tetrahedron vertices.
 */
function vertexPermutationFromMatrix(m: Mat3): number[] {
  return TETRAHEDRON_VERTICES.map((v) => {
    const rotated = mulMatVec3(m, v);
    let bestIdx = 0;
    let bestDot = -Infinity;
    for (let i = 0; i < TETRAHEDRON_VERTICES.length; i++) {
      const d = dot3(rotated, TETRAHEDRON_VERTICES[i]);
      if (d > bestDot) {
        bestDot = d;
        bestIdx = i;
      }
    }
    return bestIdx;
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
  const permutation = vertexPermutationFromMatrix(matrix);
  if (permSign(permutation) !== 1) {
    throw new Error(`Expected even permutation for A4 element, got ${formatCycleNotation(permutation)}`);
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

function midpoint(a: Vec3, b: Vec3): Vec3 {
  return scale3([a[0] + b[0], a[1] + b[1], a[2] + b[2]], 0.5);
}

/**
 * Build all 12 rotational symmetries of the regular tetrahedron (A₄).
 *
 * Structure of A₄:
 *   • 1 identity element: e
 *   • 8 three-cycles: ±120° rotations about the 4 vertex-to-opposite-face-centroid axes
 *   • 3 double transpositions: 180° rotations about the 3 opposite-edge-midpoint axes
 */
export function buildA4Elements(): SymmetryElement[] {
  const elements: SymmetryElement[] = [];

  // 1. Identity element
  elements.push(
    makeElement(
      IDENTITY_MAT3,
      [0, 0, 1],
      0,
      '0°',
      'Identity {e}',
      'Leaves every vertex, edge, and face fixed in place.',
      {
        kind: 'identity',
        label: 'No rotation axis',
        description:
          'The identity symmetry applies a 0° rotation, leaving all four vertices in their original positions.',
        anchorPoints: [],
      },
      {
        axisId: 'a4-identity',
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

  // Reference corner facing the viewer (Vertex 1) for clockwise polar traversal
  const northPole = TETRAHEDRON_VERTICES[0];

  // 2. Three 180° rotations about opposite-edge-midpoint axes (clockwise around Vertex 1)
  const edgeSeeds: readonly { e1: Edge; e2: Edge; axisName: string; shortLabel: string }[] = [
    { e1: [0, 1], e2: [2, 3], axisName: 'X-axis', shortLabel: 'X · (1–2 ↔ 3–4)' },
    { e1: [0, 2], e2: [1, 3], axisName: 'Y-axis', shortLabel: 'Y · (1–3 ↔ 2–4)' },
    { e1: [0, 3], e2: [1, 2], axisName: 'Z-axis', shortLabel: 'Z · (1–4 ↔ 2–3)' },
  ];

  const rawEdgePairs = edgeSeeds.map((entry) => {
    const m1 = midpoint(TETRAHEDRON_VERTICES[entry.e1[0]], TETRAHEDRON_VERTICES[entry.e1[1]]);
    return { ...entry, pole: alignPoleToHemisphere(m1, northPole) };
  });

  const edgePairs = sortByPolarClockwise(rawEdgePairs, northPole, (entry) => entry.pole);

  edgePairs.forEach(({ e1, e2, axisName, shortLabel, pole }, idx) => {
    const m1 = midpoint(TETRAHEDRON_VERTICES[e1[0]], TETRAHEDRON_VERTICES[e1[1]]);
    const m2 = midpoint(TETRAHEDRON_VERTICES[e2[0]], TETRAHEDRON_VERTICES[e2[1]]);
    const axis = pole;
    const matrix = rotationMatrixFromAxisAngle(axis, Math.PI);
    const pairLabel = `{${e1[0] + 1},${e1[1] + 1}} and {${e2[0] + 1},${e2[1] + 1}}`;

    elements.push(
      makeElement(
        matrix,
        axis,
        Math.PI,
        '180°',
        'Double transpositions (2,2)',
        `Half-turn swapping edge ${e1[0] + 1}–${e1[1] + 1} and edge ${e2[0] + 1}–${e2[1] + 1}.`,
        {
          kind: 'edge-midpoint',
          label: 'Opposite Edge Midpoints',
          description: `Connects the midpoint of edge ${e1[0] + 1}–${e1[1] + 1} to the midpoint of its opposite (skew) edge ${e2[0] + 1}–${e2[1] + 1}. Aligned with the ${axisName}, this 180° half-turn simultaneously swaps both pairs of vertices ${pairLabel}.`,
          anchorPoints: [m1, m2],
          highlightEdges: [e1, e2],
        },
        {
          axisId: `a4-edge-${axisName.toLowerCase()}`,
          familyIndex: idx + 1,
          familyTotal: 3,
          subPatternLabel: 'Opposite Edges',
          subPatternOrder: 1,
          withinSubPatternIndex: idx + 1,
          subPatternSize: 3,
          pole: axis,
          shortAxisLabel: shortLabel,
          angleOrder: 0,
        },
      ),
    );
  });

  // 3. Eight ±120° rotations: Vertex 1 facing you first, then base vertices clockwise
  const orderedVertices = sortByPolarClockwise(
    [0, 1, 2, 3],
    northPole,
    (vIdx) => TETRAHEDRON_VERTICES[vIdx],
  );

  orderedVertices.forEach((vIdx, orderIdx) => {
    const vertex = TETRAHEDRON_VERTICES[vIdx];
    const oppFace = TETRAHEDRON_FACES[vIdx];
    const faceCenter = centroid3(oppFace.map((idx) => TETRAHEDRON_VERTICES[idx]));
    const axis = normalize3(vertex);
    const faceVertLabels = oppFace.map((idx) => idx + 1).join(', ');
    const angleSpecs = [
      { dir: 1 as const, angleOrder: 0, angleLabel: '+120°', conjugacyClass: '3-cycles (class A)' },
      { dir: -1 as const, angleOrder: 1, angleLabel: '−120°', conjugacyClass: '3-cycles (class B)' },
    ];

    for (const { dir, angleOrder, angleLabel, conjugacyClass } of angleSpecs) {
      const signedAngle = (dir * 2 * Math.PI) / 3;
      const matrix = rotationMatrixFromAxisAngle(axis, signedAngle);

      elements.push(
        makeElement(
          matrix,
          axis,
          Math.abs(signedAngle),
          angleLabel,
          conjugacyClass,
          `Fixes vertex ${vIdx + 1} and cycles the opposite face vertices (${faceVertLabels}) by ${angleLabel}.`,
          {
            kind: 'vertex-to-face',
            label: 'Vertex → Opposite Face Centroid',
            description: `Passes through fixed vertex ${vIdx + 1} and the centroid (barycenter) of the opposite equilateral triangle formed by vertices {${faceVertLabels}}. Rotating by ${angleLabel} leaves vertex ${vIdx + 1} stationary and cyclically permutes the three opposite vertices.`,
            anchorPoints: [vertex, faceCenter],
            highlightVertices: [vIdx],
            highlightFaces: [vIdx],
          },
          {
            axisId: `a4-vf-${vIdx + 1}`,
            familyIndex: orderIdx + 1,
            familyTotal: 4,
            subPatternLabel: 'Vertex → Face',
            subPatternOrder: 1,
            withinSubPatternIndex: orderIdx + 1,
            subPatternSize: 4,
            pole: axis,
            shortAxisLabel: `V${vIdx + 1} → F{${faceVertLabels.replace(/, /g, ',')}}`,
            angleOrder,
          },
        ),
      );
    }
  });

  return elements;
}

export const A4_ELEMENTS: readonly SymmetryElement[] = buildA4Elements();

