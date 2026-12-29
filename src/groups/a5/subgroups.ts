import {
  buildPermIndex,
  conjugateSubgroupKey,
  discoverAllSubgroups,
  isNormalSubgroup,
  sortSubgroupElements,
} from '../../core/groupEngine.ts';
import type { SubgroupClass, SubgroupInstance, SymmetryElement } from '../../core/types.ts';

interface ClassMeta {
  key: string;
  name: string;
  geometricMeaning: string;
  note: string;
}

const A5_CLASS_META: Record<number, ClassMeta> = {
  1: {
    key: 'e',
    name: 'Trivial Subgroup {e}',
    geometricMeaning: 'Fixes every vertex and all 5 orthogonal frames.',
    note: 'Always normal.',
  },
  2: {
    key: 'C2',
    name: 'Cyclic Group C₂',
    geometricMeaning: '180° half-turn about one opposite-edge-midpoint axis.',
    note: '15 conjugate copies — one for each pair of parallel opposite edges.',
  },
  3: {
    key: 'C3',
    name: 'Cyclic Group C₃',
    geometricMeaning: '±120° rotations preserving one pair of opposite triangular faces.',
    note: '10 conjugate copies — one for each opposite-face-centroid axis.',
  },
  4: {
    key: 'V4',
    name: 'Klein Four-Group V₄',
    geometricMeaning: 'The 3 mutually perpendicular 180° rotations of a single orthogonal frame.',
    note: '5 conjugate copies — one for each of the 5 inscribed orthogonal frames!',
  },
  5: {
    key: 'C5',
    name: 'Cyclic Group C₅',
    geometricMeaning: 'Pentagonal (±72°, ±144°) rotations fixing one pair of opposite vertices.',
    note: '6 conjugate copies — one for each opposite-vertex axis.',
  },
  6: {
    key: 'S3',
    name: 'Dihedral / Symmetric D₃ ≅ S₃',
    geometricMeaning: 'Full stabilizer of an opposite-face axis (allows flipping the two faces).',
    note: '10 conjugate copies: 3 rotations about the face axis + 3 half-turns flipping the pair.',
  },
  10: {
    key: 'D5',
    name: 'Dihedral Group D₅',
    geometricMeaning: 'Full stabilizer of an opposite-vertex axis (allows flipping the two vertices).',
    note: '6 conjugate copies: 5 rotations about the vertex axis + 5 half-turns flipping the pair.',
  },
  12: {
    key: 'A4',
    name: 'Tetrahedral Subgroup A₄',
    geometricMeaning: 'Stabilizer of one orthogonal frame (5 inscribed tetrahedra / cubes!).',
    note: '5 conjugate copies — beautifully embeds A₄ inside A₅. Notice each fixes one frame label!',
  },
  60: {
    key: 'A5',
    name: 'Full Group A₅',
    geometricMeaning: 'All 60 orientation-preserving rotational symmetries of the icosahedron.',
    note: 'The smallest non-abelian SIMPLE group: it has NO proper non-trivial normal subgroups! This is why the general quintic equation is unsolvable by radicals.',
  },
};

/** Find which frame symbol (1..5) is fixed by every element of a subgroup, if any. */
function fixedFrameSymbol(
  ids: readonly string[],
  elementMap: ReadonlyMap<string, SymmetryElement>,
): number | null {
  for (let sym = 0; sym < 5; sym++) {
    if (ids.every((id) => elementMap.get(id)!.permutation[sym] === sym)) {
      return sym + 1;
    }
  }
  return null;
}

function labelA5Subgroup(
  ids: readonly string[],
  idx: number,
  elementMap: ReadonlyMap<string, SymmetryElement>,
): { name: string; copyLabel: string; generators: string[] } {
  const order = ids.length;
  const nonTrivial = ids.filter((id) => id !== 'e');

  if (order === 1) {
    return { name: '{e}', copyLabel: 'Identity only', generators: ['e'] };
  }
  if (order === 2) {
    const gen = nonTrivial[0];
    const el = elementMap.get(gen)!;
    return {
      name: `⟨${gen}⟩`,
      copyLabel: `#${el.pattern.familyIndex} · ${el.pattern.shortAxisLabel}`,
      generators: [gen],
    };
  }
  if (order === 3) {
    const gen = nonTrivial[0];
    const el = elementMap.get(gen)!;
    return {
      name: `⟨${gen}⟩`,
      copyLabel: `#${el.pattern.familyIndex} · ${el.pattern.shortAxisLabel}`,
      generators: [gen],
    };
  }
  if (order === 4) {
    const fixed = fixedFrameSymbol(ids, elementMap);
    return {
      name: fixed ? `V₄ (Frame #${fixed})` : `V₄ #${idx + 1}`,
      copyLabel: fixed ? `Axes of orthogonal Frame #${fixed}` : `Copy #${idx + 1}`,
      generators: nonTrivial.slice(0, 2),
    };
  }
  if (order === 5) {
    const gen = nonTrivial[0];
    const el = elementMap.get(gen)!;
    return {
      name: `⟨${gen}⟩`,
      copyLabel: `#${el.pattern.familyIndex} · ${el.pattern.shortAxisLabel}`,
      generators: [gen],
    };
  }
  if (order === 6) {
    const g3 = nonTrivial.find((id) => elementMap.get(id)!.order === 3)!;
    const g2 = nonTrivial.find((id) => elementMap.get(id)!.order === 2)!;
    const el3 = elementMap.get(g3)!;
    return {
      name: `S₃ #${el3.pattern.familyIndex}`,
      copyLabel: `${el3.pattern.shortAxisLabel} (⟨${g3}⟩, ${g2})`,
      generators: [g3, g2],
    };
  }
  if (order === 10) {
    const g5 = nonTrivial.find((id) => elementMap.get(id)!.order === 5)!;
    const g2 = nonTrivial.find((id) => elementMap.get(id)!.order === 2)!;
    const el5 = elementMap.get(g5)!;
    return {
      name: `D₅ #${el5.pattern.familyIndex}`,
      copyLabel: `${el5.pattern.shortAxisLabel} (⟨${g5}⟩, ${g2})`,
      generators: [g5, g2],
    };
  }
  if (order === 12) {
    const fixed = fixedFrameSymbol(ids, elementMap);
    const g3 = nonTrivial.find((id) => elementMap.get(id)!.order === 3)!;
    const g2 = nonTrivial.find((id) => elementMap.get(id)!.order === 2)!;
    return {
      name: fixed ? `A₄ (Fixes #${fixed})` : `A₄ #${idx + 1}`,
      copyLabel: fixed ? `Stabilizer of Frame #${fixed}` : `Copy #${idx + 1}`,
      generators: [g2, g3],
    };
  }
  const g5 = nonTrivial.find((id) => elementMap.get(id)!.order === 5)!;
  const g2 = nonTrivial.find((id) => elementMap.get(id)!.order === 2)!;
  return {
    name: 'A₅',
    copyLabel: 'All 60 icosahedral rotations',
    generators: [g2, g5],
  };
}

/**
 * Compute all 59 subgroups of A₅ programmatically and organize them into
 * their 9 conjugacy classes.
 */
export function buildA5SubgroupClasses(elements: readonly SymmetryElement[]): SubgroupClass[] {
  const elementMap = new Map(elements.map((e) => [e.id, e]));
  const byPerm = buildPermIndex(elements);
  const allSubgroups = discoverAllSubgroups(elements);

  // Group into conjugacy classes
  const classBuckets = new Map<string, string[][]>();
  for (const sg of allSubgroups) {
    let rep = sg.slice().sort().join('|');
    for (const g of elements) {
      const cand = conjugateSubgroupKey(g, sg, byPerm, elementMap);
      if (cand < rep) rep = cand;
    }
    const list = classBuckets.get(rep) ?? [];
    list.push(sortSubgroupElements(sg, elementMap));
    classBuckets.set(rep, list);
  }

  const classes: SubgroupClass[] = [];
  for (const bucket of classBuckets.values()) {
    const order = bucket[0].length;
    const meta = A5_CLASS_META[order];
    const normal = isNormalSubgroup(bucket[0], elements, byPerm, elementMap);

    const instances: SubgroupInstance[] = bucket.map((sg, idx) => {
      const info = labelA5Subgroup(sg, idx, elementMap);
      return {
        id: `a5-${meta.key}-${idx + 1}`,
        name: info.name,
        copyLabel: info.copyLabel,
        elementIds: sg,
        generatorIds: info.generators,
        isNormal: normal,
      };
    });

    // Keep cyclic / dihedral subgroup copies aligned with their geometric axis pattern order
    if (order === 2 || order === 3 || order === 5 || order === 6 || order === 10) {
      const anchorOrder = order === 6 ? 3 : order === 10 ? 5 : order;
      const getFamilyIdx = (inst: SubgroupInstance) => {
        const anchorId = inst.elementIds.find(
          (id) => elementMap.get(id)!.order === anchorOrder,
        );
        return anchorId ? elementMap.get(anchorId)!.pattern.familyIndex : 999;
      };
      instances.sort((a, b) => getFamilyIdx(a) - getFamilyIdx(b));
    } else {
      instances.sort((a, b) => a.name.localeCompare(b.name));
    }

    classes.push({
      key: meta.key,
      name: meta.name,
      order,
      index: 60 / order,
      isNormal: normal,
      geometricMeaning: meta.geometricMeaning,
      note: meta.note,
      subgroups: instances,
    });
  }

  return classes.sort((a, b) => a.order - b.order);
}

