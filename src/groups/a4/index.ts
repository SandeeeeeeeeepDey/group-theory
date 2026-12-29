import type { GroupDefinition } from '../../core/types.ts';
import { A4_ELEMENTS } from './elements.ts';
import { TETRAHEDRON_GEOMETRY } from './geometry.ts';
import { buildA4SubgroupClasses } from './subgroups.ts';

const subgroupClasses = buildA4SubgroupClasses(A4_ELEMENTS);
const totalSubgroups = subgroupClasses.reduce((sum, cls) => sum + cls.subgroups.length, 0);

/**
 * Complete self-contained definition of A₄ (the alternating group on 4 letters),
 * realized as the rotational symmetry group of the regular tetrahedron.
 */
export const a4Group: GroupDefinition = {
  id: 'a4',
  symbol: 'A₄',
  shortName: 'Tetrahedral',
  title: 'Alternating Group A₄',
  polyhedronName: 'Regular Tetrahedron',
  order: 12,
  actionDomainLabel: '4 vertices {1, 2, 3, 4}',
  actionExplanation:
    'Every orientation-preserving rotation of the regular tetrahedron induces a unique even permutation of its 4 labeled vertices. That gives an exact isomorphism between the rotation group T and A₄.',
  keyTheoremNote:
    'A₄ has order 12 and exactly 10 subgroups (orders 1, 2, 3, 4, 12) — notably NO subgroup of order 6.',
  defaultSubgroupId: 'a4-A4-1',
  geometry: TETRAHEDRON_GEOMETRY,
  elements: A4_ELEMENTS,
  elementMap: new Map(A4_ELEMENTS.map((el) => [el.id, el])),
  subgroupClasses,
  totalSubgroups,
};

