/**
 * Domain-independent helpers for organizing rotational symmetries by geometric
 * axis family, sub-pattern, and step order.
 *
 * Keeping this logic separate from any specific group (A₄, A₅, S₄, O, ...)
 * ensures every group added to `GROUP_REGISTRY` automatically gets fixed-frame
 * constellation overlays, traversal paths, axis-type filtering, and axis-to-axis
 * keyboard stepping.
 */
import type { AxisKind } from '../config/theme.ts';
import { cross3, dot3, normalize3, scale3 } from './math3d.ts';
import type { SymmetryElement, Vec3 } from './types.ts';

export interface AxisKindMeta {
  /** Compact button label for filter pills and legends. */
  shortLabel: string;
  /** Heading used when grouping elements by axis type in the inspector. */
  sectionTitle: string;
  /** Canonical progression rank (identity → 2-fold → 3-fold → 5-fold). */
  orderRank: number;
  /** One-line geometric intuition for how axes of this family are recognized. */
  hint: string;
}

export const AXIS_KIND_META: Record<AxisKind, AxisKindMeta> = {
  identity: {
    shortLabel: 'Identity',
    sectionTitle: 'Identity Element',
    orderRank: 0,
    hint: 'Leaves every feature fixed in place (0° rotation).',
  },
  'edge-midpoint': {
    shortLabel: 'Edges',
    sectionTitle: 'Opposite Edge Midpoints',
    orderRank: 1,
    hint: '180° half-turns linking antipodal edge midpoints.',
  },
  'vertex-to-face': {
    shortLabel: 'V → F',
    sectionTitle: 'Vertex → Opposite Face',
    orderRank: 2,
    hint: '±120° rotations fixing one vertex and cycling its opposite face.',
  },
  'face-to-face': {
    shortLabel: 'Faces',
    sectionTitle: 'Opposite Face Centroids',
    orderRank: 2,
    hint: '±120° rotations linking antipodal triangular face centers.',
  },
  'vertex-to-vertex': {
    shortLabel: 'Vertices',
    sectionTitle: 'Opposite Vertices',
    orderRank: 3,
    hint: '±72° / ±144° pentagonal rotations between antipodal vertices.',
  },
};

export interface DistinctAxisEntry {
  axisId: string;
  kind: AxisKind;
  familyIndex: number;
  familyTotal: number;
  subPatternLabel: string;
  subPatternOrder: number;
  withinSubPatternIndex: number;
  subPatternSize: number;
  pole: Vec3;
  shortAxisLabel: string;
  elements: SymmetryElement[];
}

export interface SubPatternGroup {
  label: string;
  order: number;
  axes: DistinctAxisEntry[];
}

export interface AxisPatternSection {
  kind: AxisKind;
  meta: AxisKindMeta;
  totalAxes: number;
  totalElements: number;
  subPatterns: SubPatternGroup[];
}

/**
 * Canonicalize an undirected axis direction so its positive pole lies in the
 * upper-front hemisphere (`y > 0`, tie-break `z > 0`, tie-break `x > 0`).
 *
 * This keeps numbered axis badges and connecting pattern paths visually calm
 * on the viewer-facing upper half of the polyhedron instead of bouncing wildly
 * across antipodal sides.
 */
export function canonicalUpperPole(v: Vec3, tol = 1e-5): Vec3 {
  const u = normalize3(v);
  if (Math.abs(u[1]) > tol) return u[1] < 0 ? scale3(u, -1) : u;
  if (Math.abs(u[2]) > tol) return u[2] < 0 ? scale3(u, -1) : u;
  if (Math.abs(u[0]) > tol) return u[0] < 0 ? scale3(u, -1) : u;
  return u;
}

/**
 * Orient an undirected axis so its pole lies in the viewer-facing hemisphere
 * centered on `referencePole` (`dot(pole, referencePole) > 0`, with deterministic
 * tie-breaking near the equator).
 */
export function alignPoleToHemisphere(v: Vec3, referencePole: Vec3, tol = 1e-4): Vec3 {
  const u = normalize3(v);
  const d = dot3(u, normalize3(referencePole));
  if (d > tol) return u;
  if (d < -tol) return scale3(u, -1);
  // Equatorial tie-break: prefer upper-front half so pairs never flicker
  return clockwiseAngleFromTop(u, referencePole) < Math.PI ? u : scale3(u, -1);
}

/**
 * Compute the clockwise angle in [0, 2π) around `referencePole` when looking
 * straight at that corner from outside the polyhedron, with 0 at 12 o'clock.
 */
export function clockwiseAngleFromTop(point: Vec3, referencePole: Vec3): number {
  const n = normalize3(referencePole);
  const upRef: Vec3 = Math.abs(n[1]) < 0.92 ? [0, 1, 0] : [0, 0, -1];
  const right = normalize3(cross3(upRef, n));
  const up = normalize3(cross3(n, right));

  const x = dot3(point, right);
  const y = dot3(point, up);
  if (Math.hypot(x, y) < 1e-6) return 0;

  // atan2(x, y): 0 at 12 o'clock, +π/2 at 3 o'clock, π at 6 o'clock, 3π/2 at 9 o'clock
  const raw = Math.atan2(x, y);
  return raw < -1e-6 ? raw + Math.PI * 2 : Math.abs(raw) < 1e-6 ? 0 : raw;
}

/**
 * Order a family of polar axis vectors ring-by-ring from the corner facing the
 * viewer down toward the equator, sweeping clockwise within each ring.
 */
export function sortByPolarClockwise<T>(
  items: readonly T[],
  referencePole: Vec3,
  getPole: (item: T) => Vec3,
): T[] {
  const n = normalize3(referencePole);
  return [...items].sort((a, b) => {
    const pa = getPole(a);
    const pb = getPole(b);
    // Group into latitude rings (2-decimal quantization groups exact rings cleanly)
    const ringA = Math.round(dot3(pa, n) * 50) / 50;
    const ringB = Math.round(dot3(pb, n) * 50) / 50;
    if (ringA !== ringB) return ringB - ringA;
    return clockwiseAngleFromTop(pa, n) - clockwiseAngleFromTop(pb, n);
  });
}

/**
 * Order subgroup element IDs in canonical geometric-pattern order:
 *   identity → axis kind (2-fold → 3-fold → 5-fold)
 *            → sub-pattern group → index within sub-pattern
 *            → family index → rotation angle order around that axis.
 */
export function orderSubgroupElements(
  ids: readonly string[],
  elementMap: ReadonlyMap<string, SymmetryElement>,
): string[] {
  return [...ids].sort((aId, bId) => {
    const a = elementMap.get(aId)!;
    const b = elementMap.get(bId)!;

    const rankA = AXIS_KIND_META[a.axisConstruction.kind].orderRank;
    const rankB = AXIS_KIND_META[b.axisConstruction.kind].orderRank;
    if (rankA !== rankB) return rankA - rankB;

    if (a.axisConstruction.kind !== b.axisConstruction.kind) {
      return a.axisConstruction.kind.localeCompare(b.axisConstruction.kind);
    }

    const pa = a.pattern;
    const pb = b.pattern;
    if (pa.subPatternOrder !== pb.subPatternOrder) {
      return pa.subPatternOrder - pb.subPatternOrder;
    }
    if (pa.withinSubPatternIndex !== pb.withinSubPatternIndex) {
      return pa.withinSubPatternIndex - pb.withinSubPatternIndex;
    }
    if (pa.familyIndex !== pb.familyIndex) {
      return pa.familyIndex - pb.familyIndex;
    }
    if (pa.angleOrder !== pb.angleOrder) {
      return pa.angleOrder - pb.angleOrder;
    }
    return a.cycleNotation.localeCompare(b.cycleNotation);
  });
}

/** Group an ordered list of elements into AxisKind → SubPattern → DistinctAxis. */
export function groupElementsByAxisPattern(
  elements: readonly SymmetryElement[],
): AxisPatternSection[] {
  const sectionMap = new Map<AxisKind, AxisPatternSection>();

  for (const el of elements) {
    const kind = el.axisConstruction.kind;
    let section = sectionMap.get(kind);
    if (!section) {
      section = {
        kind,
        meta: AXIS_KIND_META[kind],
        totalAxes: 0,
        totalElements: 0,
        subPatterns: [],
      };
      sectionMap.set(kind, section);
    }
    section.totalElements += 1;

    let sub = section.subPatterns.find((sp) => sp.label === el.pattern.subPatternLabel);
    if (!sub) {
      sub = {
        label: el.pattern.subPatternLabel,
        order: el.pattern.subPatternOrder,
        axes: [],
      };
      section.subPatterns.push(sub);
    }

    let axisEntry = sub.axes.find((ax) => ax.axisId === el.pattern.axisId);
    if (!axisEntry) {
      axisEntry = {
        axisId: el.pattern.axisId,
        kind,
        familyIndex: el.pattern.familyIndex,
        familyTotal: el.pattern.familyTotal,
        subPatternLabel: el.pattern.subPatternLabel,
        subPatternOrder: el.pattern.subPatternOrder,
        withinSubPatternIndex: el.pattern.withinSubPatternIndex,
        subPatternSize: el.pattern.subPatternSize,
        pole: el.pattern.pole,
        shortAxisLabel: el.pattern.shortAxisLabel,
        elements: [],
      };
      sub.axes.push(axisEntry);
      section.totalAxes += 1;
    }
    axisEntry.elements.push(el);
  }

  const sections = [...sectionMap.values()].sort(
    (a, b) => a.meta.orderRank - b.meta.orderRank || a.kind.localeCompare(b.kind),
  );

  for (const section of sections) {
    section.subPatterns.sort((a, b) => a.order - b.order);
    for (const sub of section.subPatterns) {
      sub.axes.sort(
        (a, b) =>
          a.withinSubPatternIndex - b.withinSubPatternIndex ||
          a.familyIndex - b.familyIndex,
      );
      for (const ax of sub.axes) {
        ax.elements.sort((a, b) => a.pattern.angleOrder - b.pattern.angleOrder);
      }
    }
  }

  return sections;
}

/** Return the ordered list of distinct non-identity axes for a given AxisKind. */
export function getAxisFamilyDistinctAxes(
  elements: readonly SymmetryElement[],
  kind: AxisKind,
): DistinctAxisEntry[] {
  if (kind === 'identity') return [];
  const section = groupElementsByAxisPattern(
    elements.filter((el) => el.axisConstruction.kind === kind),
  )[0];
  if (!section) return [];
  return section.subPatterns.flatMap((sp) => sp.axes);
}

/** List distinct non-identity axis kinds present in a list of elements, in canonical order. */
export function getAvailableAxisKinds(elements: readonly SymmetryElement[]): AxisKind[] {
  const present = new Set<AxisKind>();
  for (const el of elements) {
    if (el.axisConstruction.kind !== 'identity') {
      present.add(el.axisConstruction.kind);
    }
  }
  return [...present].sort(
    (a, b) => AXIS_KIND_META[a].orderRank - AXIS_KIND_META[b].orderRank || a.localeCompare(b),
  );
}

/** Return a flattened ordered list of distinct non-identity axis entries across `elements`. */
export function getDistinctAxesInOrder(
  elements: readonly SymmetryElement[],
): DistinctAxisEntry[] {
  const result: DistinctAxisEntry[] = [];
  const byId = new Map<string, DistinctAxisEntry>();
  for (const el of elements) {
    if (el.axisConstruction.kind === 'identity') continue;
    let entry = byId.get(el.pattern.axisId);
    if (!entry) {
      entry = {
        axisId: el.pattern.axisId,
        kind: el.axisConstruction.kind,
        familyIndex: el.pattern.familyIndex,
        familyTotal: el.pattern.familyTotal,
        subPatternLabel: el.pattern.subPatternLabel,
        subPatternOrder: el.pattern.subPatternOrder,
        withinSubPatternIndex: el.pattern.withinSubPatternIndex,
        subPatternSize: el.pattern.subPatternSize,
        pole: el.pattern.pole,
        shortAxisLabel: el.pattern.shortAxisLabel,
        elements: [],
      };
      byId.set(el.pattern.axisId, entry);
      result.push(entry);
    }
    entry.elements.push(el);
  }
  return result;
}

/**
 * Compute the element index corresponding to the next (`+1`) or previous (`-1`)
 * distinct rotation axis inside `elements`, preserving the current angle slot
 * when the target axis carries the same rotation family.
 */
export function getAdjacentAxisElementIndex(
  elements: readonly SymmetryElement[],
  currentIndex: number,
  direction: 1 | -1,
): number {
  const axes = getDistinctAxesInOrder(elements);
  if (axes.length === 0) return 0;

  const current = elements[currentIndex];
  if (!current || current.order === 1) {
    const targetAxis = direction === 1 ? axes[0] : axes[axes.length - 1];
    return elements.findIndex((el) => el.id === targetAxis.elements[0].id);
  }

  const currentAxisIdx = axes.findIndex((ax) => ax.axisId === current.pattern.axisId);
  if (currentAxisIdx === -1) return 0;

  const nextAxisIdx = (currentAxisIdx + direction + axes.length) % axes.length;
  const nextAxis = axes[nextAxisIdx];
  const preferredAngleOrder = current.pattern.angleOrder;
  const matching =
    nextAxis.elements.find((el) => el.pattern.angleOrder === preferredAngleOrder) ??
    nextAxis.elements[0];
  return elements.findIndex((el) => el.id === matching.id);
}

/** Signed rotation angle in radians matching `angleLabel` ("+120°", "−120°", "180°", "0°"). */
export function signedAngleRad(el: SymmetryElement): number {
  if (el.order === 1) return 0;
  return el.angleLabel.startsWith('−') || el.angleLabel.startsWith('-')
    ? -el.angleRad
    : el.angleRad;
}

