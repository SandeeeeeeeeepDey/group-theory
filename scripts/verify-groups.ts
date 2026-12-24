/**
 * Mathematical verification suite for Symmetry Atlas.
 * Run with: npm run verify:math
 *
 * Checks:
 *  - Exact element counts (|A₄| = 12, |A₅| = 60)
 *  - Every permutation is unique and even (sign = +1)
 *  - Group isomorphism: permutation composition matches matrix multiplication
 *  - Exact subgroup counts (A₄: 10 across 5 classes, A₅: 59 across 9 classes)
 *  - Normality invariants (A₄ has 1 proper normal subgroup V₄; A₅ is simple!)
 */
import { mat3Equal, mulMat3 } from '../src/core/math3d.ts';
import { composePerm, permKey, permSign } from '../src/core/permutation.ts';
import { GROUP_REGISTRY } from '../src/core/registry.ts';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

for (const group of GROUP_REGISTRY) {
  console.log(`\n=== Verifying ${group.symbol} (${group.polyhedronName}) ===`);

  // 1. Order & uniqueness
  assert(group.elements.length === group.order, `${group.symbol}: expected ${group.order} elements, got ${group.elements.length}`);
  const permSet = new Set(group.elements.map((e) => permKey(e.permutation)));
  assert(permSet.size === group.order, `${group.symbol}: permutations are not all unique (${permSet.size}/${group.order})`);

  // 2. Evenness
  for (const el of group.elements) {
    assert(permSign(el.permutation) === 1, `${group.symbol}: element ${el.cycleNotation} is odd!`);
  }

  // 3. Homomorphism / isomorphism check (R_a * R_b corresponds to p_a ∘ p_b)
  for (const a of group.elements) {
    for (const b of group.elements) {
      const matProd = mulMat3(a.matrix, b.matrix);
      const permProd = composePerm(a.permutation, b.permutation);
      const target = group.elements.find((e) => permKey(e.permutation) === permKey(permProd));
      assert(!!target, `${group.symbol}: closure failed for ${a.cycleNotation} * ${b.cycleNotation}`);
      assert(
        mat3Equal(matProd, target!.matrix, 1e-3),
        `${group.symbol}: matrix mismatch for ${a.cycleNotation} * ${b.cycleNotation}`,
      );
    }
  }

  // 4. Subgroup classes summary
  const summary = group.subgroupClasses.map((c) => `${c.key}(|H|=${c.order}, ×${c.subgroups.length}${c.isNormal ? ', normal' : ''})`);
  console.log(`  Elements verified: ${group.elements.length} (all even, isomorphism exact)`);
  console.log(`  Subgroups: ${group.totalSubgroups} across ${group.subgroupClasses.length} classes`);
  console.log(`  Classes: ${summary.join(', ')}`);

  if (group.id === 'a4') {
    assert(group.totalSubgroups === 10, `A4 expected 10 subgroups, got ${group.totalSubgroups}`);
    assert(group.subgroupClasses.length === 5, `A4 expected 5 conjugacy classes, got ${group.subgroupClasses.length}`);
    const properNormal = group.subgroupClasses.filter((c) => c.isNormal && c.order > 1 && c.order < 12);
    assert(properNormal.length === 1 && properNormal[0].order === 4, 'A4 unique proper normal subgroup must be V4');
  }

  if (group.id === 'a5') {
    assert(group.totalSubgroups === 59, `A5 expected 59 subgroups, got ${group.totalSubgroups}`);
    assert(group.subgroupClasses.length === 9, `A5 expected 9 conjugacy classes, got ${group.subgroupClasses.length}`);
    const properNormal = group.subgroupClasses.filter((c) => c.isNormal && c.order > 1 && c.order < 60);
    assert(properNormal.length === 0, 'A5 must be simple (no proper normal subgroups)');
  }
}

console.log('\nAll mathematical invariants PASSED!');

