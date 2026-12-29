import type { AxisKind } from '../config/theme.ts';

/** 3D Cartesian vector as an immutable tuple [x, y, z]. */
export type Vec3 = readonly [number, number, number];

/** 3×3 rotation matrix in row-major order. */
export type Mat3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

/** A face of a convex polyhedron indexed by vertex indices (CCW outward winding). */
export type Face = readonly number[];

/** A single edge connecting two vertex indices [i, j]. */
export type Edge = readonly [number, number];

/**
 * Geometric description of how a symmetry rotation axis is constructed
 * directly from features of the polyhedron.
 */
export interface AxisConstruction {
  /** Categorical kind used for color-coding and filtering. */
  kind: AxisKind;
  /** Short human-readable label (e.g., "Vertex → Opposite Face"). */
  label: string;
  /** Step-by-step explanation of how the axis is geometrically formed. */
  description: string;
  /** Exact points (in local polyhedron space) highlighted as geometric anchors. */
  anchorPoints: readonly Vec3[];
  /** Optional vertex indices to highlight with glowing rings. */
  highlightVertices?: readonly number[];
  /** Optional edge pairs to highlight (e.g., the two opposite skew/parallel edges). */
  highlightEdges?: readonly Edge[];
  /** Optional face indices to highlight with translucent luminous fill. */
  highlightFaces?: readonly number[];
}

/**
 * Optional overlay frame showing what set of objects the permutation acts on.
 * For A₄, the permutation acts directly on the 4 vertices.
 * For A₅, the permutation acts on the 5 mutually orthogonal edge-midpoint frames.
 */
export interface OrthogonalFrame {
  /** 1-based label matching permutation symbols (1..5). */
  label: number;
  /** Three mutually orthogonal unit axis vectors defining this frame. */
  axes: readonly [Vec3, Vec3, Vec3];
  /** Color used when drawing this frame in the 3D viewport. */
  color: string;
}

/** Pure geometric data for a polyhedron. */
export interface PolyhedronGeometry {
  name: string;
  /** Number of vertices, edges, and faces. */
  counts: { vertices: number; edges: number; faces: number };
  vertices: readonly Vec3[];
  edges: readonly Edge[];
  faces: readonly Face[];
  /** Whether to render numeric labels directly on the vertices (true for A₄). */
  labelVertices: boolean;
  /** Optional vertex labels (defaults to "1", "2", ...). */
  vertexLabels?: readonly string[];
  /** Optional 5-frame system explaining A₅'s faithful permutation action. */
  frames?: readonly OrthogonalFrame[];
  /** Radius of the bounding sphere used to size the rotation axis line. */
  axisHalfLength: number;
}

/**
 * Viewport presentation mode:
 *  - `'fixed'`: keeps the polyhedron stationary in its home orientation while
 *    revealing the full geometric axis family, traversal path, and in-place
 *    orbital motion cues so learners can build a stable mental map.
 *  - `'referential'`: animates the polyhedron from the identity wireframe to
 *    the active rotation, centralizing each individual movement.
 */
export type ViewMode = 'fixed' | 'referential';

/**
 * Geometric sequence metadata placing a rotation inside its axis family's
 * memorable spatial pattern (e.g. 3 golden rectangles, 4 cube diagonals,
 * 5 orthogonal frames, or vertices 1 → 2 → 3 → 4).
 */
export interface AxisPatternInfo {
  /** Stable identifier shared by all rotations about the same geometric axis. */
  axisId: string;
  /** 1-based index of this axis inside its AxisKind family in the full group. */
  familyIndex: number;
  /** Total distinct axes of this AxisKind in the full group (e.g. 3, 4, 6, 10, 15). */
  familyTotal: number;
  /** Geometric sub-pattern name (e.g. "YZ Golden Rect.", "Cube Diagonals", "Frame #1 · XYZ"). */
  subPatternLabel: string;
  /** 1-based sort order of this sub-pattern inside the axis family. */
  subPatternOrder: number;
  /** 1-based position of this axis inside its sub-pattern (e.g. 1..2, 1..3, 1..4). */
  withinSubPatternIndex: number;
  /** Total axes belonging to this sub-pattern. */
  subPatternSize: number;
  /** Canonical unit pole vector used to lay out badges and traversal paths cleanly. */
  pole: Vec3;
  /** Concise geometric axis label shown in grouped pattern lists (e.g. "V1 ↔ V4", "X-axis"). */
  shortAxisLabel: string;
  /** Sort key ordering multiple angles around the same axis (e.g. +72°, +144°, −144°, −72°). */
  angleOrder: number;
}

/** A single rotational symmetry element inside a finite point group. */
export interface SymmetryElement {
  /** Stable unique identifier within the group (e.g. "e", "(1 2)(3 4)"). */
  id: string;
  /** Clean cycle notation for mathematical display (e.g. "(1 2 3)"). */
  cycleNotation: string;
  /** 0-based permutation array p where symbol i maps to p[i]. */
  permutation: readonly number[];
  /** Exact 3×3 proper orthogonal rotation matrix (det = +1). */
  matrix: Mat3;
  /** Unit rotation axis vector (arbitrary unit vector for identity). */
  axis: Vec3;
  /** Rotation angle in radians in [0, π]. */
  angleRad: number;
  /** Signed rotation angle label for display (e.g., "+120°", "180°", "0°"). */
  angleLabel: string;
  /** Element order (smallest k ≥ 1 such that g^k = e). */
  order: number;
  /** Conjugacy class label within the parent group. */
  conjugacyClass: string;
  /** Plain-English summary of this specific symmetry action. */
  summary: string;
  /** Exact geometric construction of this element's rotation axis. */
  axisConstruction: AxisConstruction;
  /** Structured spatial pattern info for fixed-frame exploration & ordered stepping. */
  pattern: AxisPatternInfo;
}

/** One subgroup instance inside a group's subgroup lattice. */
export interface SubgroupInstance {
  /** Stable identifier (e.g. "a4-v4-1"). */
  id: string;
  /** Display name (e.g. "V₄", "⟨(1 2 3)⟩"). */
  name: string;
  /** Short subtitle distinguishing conjugate copies (e.g. "Fixes vertex 4"). */
  copyLabel: string;
  /** Element IDs belonging to this subgroup, ordered nicely for stepping. */
  elementIds: readonly string[];
  /** Generator element IDs that produce this subgroup under closure. */
  generatorIds: readonly string[];
  /** Whether this subgroup is normal in the parent group. */
  isNormal: boolean;
}

/** A conjugacy class of subgroups (groups together isomorphic/conjugate copies). */
export interface SubgroupClass {
  /** Class key (e.g. "C2", "C3", "V4", "D5", "A4"). */
  key: string;
  /** Isomorphism type name (e.g. "Klein Four-Group (V₄)"). */
  name: string;
  /** Group order |H|. */
  order: number;
  /** Index [G : H] = |G| / |H|. */
  index: number;
  /** Whether subgroups in this class are normal in G. */
  isNormal: boolean;
  /** Geometric intuition for what this subgroup stabilizes. */
  geometricMeaning: string;
  /** Concise mathematical/structural note shown in the sidebar or inspector. */
  note: string;
  /** All conjugate subgroup instances in this class. */
  subgroups: readonly SubgroupInstance[];
}

/**
 * Complete self-contained definition of a finite symmetry group.
 * To add a new group to Symmetry Atlas, create a new folder under `src/groups/<name>/`
 * exporting an object that satisfies this interface, and register it in `src/core/registry.ts`.
 */
export interface GroupDefinition {
  id: string;
  symbol: string;
  shortName: string;
  title: string;
  polyhedronName: string;
  order: number;
  /** What the permutations act on (e.g. "4 vertices" or "5 orthogonal edge frames"). */
  actionDomainLabel: string;
  /** Brief description of the isomorphism between geometry and permutations. */
  actionExplanation: string;
  /** Key fact highlighted for learners (e.g. "A₄ has no subgroup of order 6"). */
  keyTheoremNote: string;
  /** Default subgroup instance selected when opening this group. */
  defaultSubgroupId: string;
  geometry: PolyhedronGeometry;
  elements: readonly SymmetryElement[];
  /** Map from element ID to SymmetryElement for O(1) lookup. */
  elementMap: ReadonlyMap<string, SymmetryElement>;
  subgroupClasses: readonly SubgroupClass[];
  /** Total number of subgroups across all classes. */
  totalSubgroups: number;
}

