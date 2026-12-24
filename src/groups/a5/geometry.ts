import { add3, canonicalAxis, cross3, dot3, dist3, normalize3, scale3 } from '../../core/math3d.ts';
import type { Edge, Face, OrthogonalFrame, PolyhedronGeometry, Vec3 } from '../../core/types.ts';

/** Golden ratio φ = (1 + √5) / 2. */
export const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * 12 vertices of the regular icosahedron formed from the cyclic permutations of
 * (0, ±1, ±φ), normalized to lie on the unit sphere.
 */
const RAW_VERTICES: readonly Vec3[] = [
  // Rectangle in the YZ plane
  [0, 1, PHI],
  [0, 1, -PHI],
  [0, -1, PHI],
  [0, -1, -PHI],
  // Rectangle in the XY plane
  [1, PHI, 0],
  [1, -PHI, 0],
  [-1, PHI, 0],
  [-1, -PHI, 0],
  // Rectangle in the XZ plane
  [PHI, 0, 1],
  [-PHI, 0, 1],
  [PHI, 0, -1],
  [-PHI, 0, -1],
];

export const ICOSAHEDRON_VERTICES: readonly Vec3[] = RAW_VERTICES.map((v) =>
  normalize3(v),
);

/**
 * Discover the 30 edges by exact shortest pairwise vertex distance.
 * (All 30 edges have identical length 2 / √(1 + φ²).)
 */
function computeEdges(vertices: readonly Vec3[]): Edge[] {
  let minDist = Infinity;
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = dist3(vertices[i], vertices[j]);
      if (d < minDist) minDist = d;
    }
  }
  const edges: Edge[] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      if (Math.abs(dist3(vertices[i], vertices[j]) - minDist) < 1e-4) {
        edges.push([i, j]);
      }
    }
  }
  return edges;
}

/**
 * Discover the 20 equilateral triangular faces from edge adjacency,
 * oriented with outward CCW winding.
 */
function computeFaces(vertices: readonly Vec3[], edges: readonly Edge[]): Face[] {
  const adj = new Map<number, Set<number>>();
  for (let i = 0; i < vertices.length; i++) adj.set(i, new Set());
  for (const [a, b] of edges) {
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  }

  const faces: Face[] = [];
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!adj.get(i)!.has(j)) continue;
      for (let k = j + 1; k < n; k++) {
        if (!adj.get(i)!.has(k) || !adj.get(j)!.has(k)) continue;
        const v0 = vertices[i];
        const v1 = vertices[j];
        const v2 = vertices[k];
        const e1: Vec3 = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
        const e2: Vec3 = [v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]];
        const normal = cross3(e1, e2);
        const center = scale3(add3(add3(v0, v1), v2), 1 / 3);
        // Ensure outward winding (normal points away from origin)
        if (dot3(normal, center) >= 0) {
          faces.push([i, j, k]);
        } else {
          faces.push([i, k, j]);
        }
      }
    }
  }
  return faces;
}

/**
 * Compute the 15 undirected opposite-edge-midpoint axes of the icosahedron,
 * and partition them into the UNIQUE 5 mutually orthogonal triples (frames).
 *
 * These 5 frames correspond geometrically to the 5 cubes inscribed in the
 * dual dodecahedron. Every rotational symmetry of the icosahedron permutes
 * these 5 frames as an even permutation in A₅!
 */
export const ICOSAHEDRON_EDGES: readonly Edge[] = computeEdges(ICOSAHEDRON_VERTICES);
export const ICOSAHEDRON_FACES: readonly Face[] = computeFaces(
  ICOSAHEDRON_VERTICES,
  ICOSAHEDRON_EDGES,
);

const FRAME_COLORS = ['#58C4DD', '#F4D03F', '#FC6255', '#83C167', '#9A72AC'] as const;

function computeEdgeMidpointAxes(): Vec3[] {
  const axes: Vec3[] = [];
  for (const [a, b] of ICOSAHEDRON_EDGES) {
    const mid = canonicalAxis(
      scale3(add3(ICOSAHEDRON_VERTICES[a], ICOSAHEDRON_VERTICES[b]), 0.5),
    );
    if (!axes.some((existing) => Math.abs(Math.abs(dot3(existing, mid)) - 1) < 1e-4)) {
      axes.push(mid);
    }
  }
  return axes;
}

function computeOrthogonalFrames(edgeAxes: readonly Vec3[]): OrthogonalFrame[] {
  const triples: [Vec3, Vec3, Vec3][] = [];
  for (let i = 0; i < edgeAxes.length; i++) {
    for (let j = i + 1; j < edgeAxes.length; j++) {
      if (Math.abs(dot3(edgeAxes[i], edgeAxes[j])) > 1e-4) continue;
      for (let k = j + 1; k < edgeAxes.length; k++) {
        if (
          Math.abs(dot3(edgeAxes[i], edgeAxes[k])) < 1e-4 &&
          Math.abs(dot3(edgeAxes[j], edgeAxes[k])) < 1e-4
        ) {
          triples.push([edgeAxes[i], edgeAxes[j], edgeAxes[k]]);
        }
      }
    }
  }

  // Place the coordinate-axis-aligned frame first as Frame 1 for visual clarity
  triples.sort((a, b) => {
    const score = (t: [Vec3, Vec3, Vec3]) =>
      t.reduce((acc, v) => acc + Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])), 0);
    return score(b) - score(a);
  });

  return triples.map((axes, idx) => ({
    label: idx + 1,
    axes,
    color: FRAME_COLORS[idx % FRAME_COLORS.length],
  }));
}

export const EDGE_MIDPOINT_AXES: readonly Vec3[] = computeEdgeMidpointAxes();
export const ICOSAHEDRON_FRAMES: readonly OrthogonalFrame[] = computeOrthogonalFrames(EDGE_MIDPOINT_AXES);

export const ICOSAHEDRON_GEOMETRY: PolyhedronGeometry = {
  name: 'Regular Icosahedron',
  counts: { vertices: 12, edges: 30, faces: 20 },
  vertices: ICOSAHEDRON_VERTICES,
  edges: ICOSAHEDRON_EDGES,
  faces: ICOSAHEDRON_FACES,
  labelVertices: false,
  frames: ICOSAHEDRON_FRAMES,
  axisHalfLength: 1.48,
};

