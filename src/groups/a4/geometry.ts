import { normalize3 } from '../../core/math3d.ts';
import type { Edge, Face, PolyhedronGeometry, Vec3 } from '../../core/types.ts';

/**
 * Regular tetrahedron inscribed in the cube [-1, 1]³ and normalized to the unit sphere.
 *
 * Choosing alternating cube vertices gives the cleanest possible symmetry axes:
 *   • Opposite-edge-midpoint axes align EXACTLY with the X, Y, and Z coordinate axes.
 *   • Vertex-to-opposite-face axes align with the four main cube diagonals.
 */
const RAW_VERTICES: readonly Vec3[] = [
  [1, 1, 1],    // Vertex 1 (label "1")
  [1, -1, -1],  // Vertex 2 (label "2")
  [-1, 1, -1],  // Vertex 3 (label "3")
  [-1, -1, 1],  // Vertex 4 (label "4")
];

export const TETRAHEDRON_VERTICES: readonly Vec3[] = RAW_VERTICES.map((v) =>
  normalize3(v),
);

/**
 * 4 triangular faces ordered outward (right-hand rule CCW when viewed from outside).
 * Face index i is opposite vertex i:
 *   Face 0 is opposite Vertex 1 -> (2, 4, 3) -> [1, 3, 2]
 *   Face 1 is opposite Vertex 2 -> (1, 3, 4) -> [0, 2, 3]
 *   Face 2 is opposite Vertex 3 -> (1, 4, 2) -> [0, 3, 1]
 *   Face 3 is opposite Vertex 4 -> (1, 2, 3) -> [0, 1, 2]
 */
export const TETRAHEDRON_FACES: readonly Face[] = [
  [1, 3, 2], // Opposite vertex 1
  [0, 2, 3], // Opposite vertex 2
  [0, 3, 1], // Opposite vertex 3
  [0, 1, 2], // Opposite vertex 4
];

/** 6 edges of the regular tetrahedron (all pairs among 4 vertices). */
export const TETRAHEDRON_EDGES: readonly Edge[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

export const TETRAHEDRON_GEOMETRY: PolyhedronGeometry = {
  name: 'Regular Tetrahedron',
  counts: { vertices: 4, edges: 6, faces: 4 },
  vertices: TETRAHEDRON_VERTICES,
  edges: TETRAHEDRON_EDGES,
  faces: TETRAHEDRON_FACES,
  labelVertices: true,
  vertexLabels: ['1', '2', '3', '4'],
  axisHalfLength: 1.55,
};

