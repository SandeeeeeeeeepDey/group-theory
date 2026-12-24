import { a4Group } from '../groups/a4/index.ts';
import { a5Group } from '../groups/a5/index.ts';
import type { GroupDefinition } from './types.ts';

/**
 * Central registry of all symmetry groups in Symmetry Atlas.
 *
 * Adding a new group (e.g. S₄, D₆, O_h) is intentionally minimal:
 *   1. Create `src/groups/<groupId>/` exporting a `GroupDefinition`.
 *   2. Import it here and append it to `GROUP_REGISTRY`.
 */
export const GROUP_REGISTRY: readonly GroupDefinition[] = [a4Group, a5Group];

export function getGroupById(id: string): GroupDefinition {
  return GROUP_REGISTRY.find((g) => g.id === id) ?? GROUP_REGISTRY[0];
}

