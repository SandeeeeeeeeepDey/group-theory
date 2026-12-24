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

const A4_CLASS_META: Record<number, ClassMeta> = {
  1: {
    key: 'e',
    name: 'Trivial Subgroup {e}',
    geometricMeaning: 'Fixes every vertex individually — no non-trivial motion.',
    note: 'Always a normal subgroup of every group.',
  },
  2: {
    key: 'C2',
    name: 'Cyclic Group C₂',
    geometricMeaning: 'Half-turn symmetry (180°) about one opposite-edge-midpoint axis.',
    note: '3 conjugate copies, one for each pair of opposite skew edges (X, Y, Z axes).',
  },
  3: {
    key: 'C3',
    name: 'Cyclic Group C₃',
    geometricMeaning: 'Rotational stabilizer of one vertex and its opposite triangular face.',
    note: '4 conjugate copies, corresponding to the 4 vertices (and 4 faces) of the tetrahedron.',
  },
  4: {
    key: 'V4',
    name: 'Klein Four-Group V₄',
    geometricMeaning: 'All 180° edge-midpoint half-turns together with the identity.',
    note: 'The unique proper non-trivial NORMAL subgroup of A₄. Quotient A₄ / V₄ ≅ C₃.',
  },
  12: {
    key: 'A4',
    name: 'Full Group A₄',
    geometricMeaning: 'All 12 orientation-preserving rotational symmetries of the tetrahedron.',
    note: 'Famously the smallest group showing the converse of Lagrange’s theorem is false: order 6 divides 12, yet A₄ has NO subgroup of order 6.',
  },
};

function labelA4Subgroup(ids: readonly string[], elementMap: ReadonlyMap<string, SymmetryElement>): {
  name: string;
  copyLabel: string;
  generators: string[];
} {
  const order = ids.length;
  if (order === 1) {
    return { name: '{e}', copyLabel: 'Identity only', generators: ['e'] };
  }
  if (order === 2) {
    const gen = ids.find((id) => id !== 'e')!;
    const el = elementMap.get(gen)!;
    const axisShort = el.axisConstruction.description.includes('X-axis')
      ? 'X-axis'
      : el.axisConstruction.description.includes('Y-axis')
        ? 'Y-axis'
        : 'Z-axis';
    return { name: `⟨${gen}⟩`, copyLabel: `Edge-midpoint ${axisShort}`, generators: [gen] };
  }
  if (order === 3) {
    const gen = ids.find((id) => id !== 'e')!;
    const el = elementMap.get(gen)!;
    const fixedVertex = el.axisConstruction.highlightVertices?.[0] ?? 0;
    return {
      name: `⟨${gen}⟩`,
      copyLabel: `Fixes vertex ${fixedVertex + 1}`,
      generators: [gen],
    };
  }
  if (order === 4) {
    const gens = ids.filter((id) => id !== 'e').slice(0, 2);
    return {
      name: 'V₄',
      copyLabel: 'All 3 edge axes (X, Y, Z)',
      generators: gens,
    };
  }
  return {
    name: 'A₄',
    copyLabel: 'All 12 rotations',
    generators: ['(1 2)(3 4)', '(2 3 4)'],
  };
}

/**
 * Compute all 10 subgroups of A₄ programmatically and organize them by conjugacy class.
 */
export function buildA4SubgroupClasses(elements: readonly SymmetryElement[]): SubgroupClass[] {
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
    const meta = A4_CLASS_META[order];
    const normal = isNormalSubgroup(bucket[0], elements, byPerm, elementMap);

    const instances: SubgroupInstance[] = bucket
      .map((sg, idx) => {
        const info = labelA4Subgroup(sg, elementMap);
        return {
          id: `a4-${meta.key}-${idx + 1}`,
          name: info.name,
          copyLabel: info.copyLabel,
          elementIds: sg,
          generatorIds: info.generators,
          isNormal: normal,
        };
      })
      .sort((a, b) => a.copyLabel.localeCompare(b.copyLabel));

    classes.push({
      key: meta.key,
      name: meta.name,
      order,
      index: 12 / order,
      isNormal: normal,
      geometricMeaning: meta.geometricMeaning,
      note: meta.note,
      subgroups: instances,
    });
  }

  return classes.sort((a, b) => a.order - b.order);
}

