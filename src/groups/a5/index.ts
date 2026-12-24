import type { GroupDefinition } from '../../core/types.ts';
import { A5_ELEMENTS } from './elements.ts';
import { ICOSAHEDRON_GEOMETRY } from './geometry.ts';
import { buildA5SubgroupClasses } from './subgroups.ts';

const subgroupClasses = buildA5SubgroupClasses(A5_ELEMENTS);
const totalSubgroups = subgroupClasses.reduce((sum, cls) => sum + cls.subgroups.length, 0);

/**
 * Complete self-contained definition of A₅ (the alternating group on 5 letters),
 * realized as the rotational symmetry group of the regular icosahedron.
 */
export const a5Group: GroupDefinition = {
  id: 'a5',
  symbol: 'A₅',
  shortName: 'Icosahedral',
  title: 'Alternating Group A₅',
  polyhedronName: 'Regular Icosahedron',
  order: 60,
  actionDomainLabel: '5 orthogonal edge-midpoint frames',
  actionExplanation:
    'The icosahedron’s 15 opposite-edge-midpoint axes split uniquely into 5 mutually perpendicular triples (frames). Every rotation permutes those 5 frames by a unique even permutation, giving an exact isomorphism I ≅ A₅.',
  keyTheoremNote:
    'A₅ has order 60 and exactly 59 subgroups across 9 conjugacy classes — and is the smallest non-abelian simple group (zero proper normal subgroups).',
  defaultSubgroupId: 'a5-A4-1',
  geometry: ICOSAHEDRON_GEOMETRY,
  elements: A5_ELEMENTS,
  elementMap: new Map(A5_ELEMENTS.map((el) => [el.id, el])),
  subgroupClasses,
  totalSubgroups,
};

