/**
 * Pure permutation utilities over {0, 1, ..., n - 1}.
 * Rendered in standard 1-based disjoint cycle notation (e.g. "(1 2)(3 4)").
 */

/** Compose permutations (p ∘ q)(i) = p(q(i)). */
export function composePerm(p: readonly number[], q: readonly number[]): number[] {
  return q.map((val) => p[val]);
}

/** Invert a permutation p⁻¹. */
export function invertPerm(p: readonly number[]): number[] {
  const inv = new Array<number>(p.length);
  for (let i = 0; i < p.length; i++) {
    inv[p[i]] = i;
  }
  return inv;
}

/** Canonical string key for hashing permutations. */
export function permKey(p: readonly number[]): string {
  return p.join(',');
}

/** Decompose a permutation into disjoint cycles of length ≥ 2 (0-based indices). */
export function disjointCycles(p: readonly number[]): number[][] {
  const visited = new Array<boolean>(p.length).fill(false);
  const cycles: number[][] = [];
  for (let i = 0; i < p.length; i++) {
    if (visited[i] || p[i] === i) {
      visited[i] = true;
      continue;
    }
    const cycle: number[] = [];
    let cur = i;
    while (!visited[cur]) {
      visited[cur] = true;
      cycle.push(cur);
      cur = p[cur];
    }
    cycles.push(cycle);
  }
  return cycles;
}

/** Format a permutation in standard 1-based cycle notation, e.g. "(1 2)(3 4)" or "e". */
export function formatCycleNotation(p: readonly number[]): string {
  const cycles = disjointCycles(p);
  if (cycles.length === 0) return 'e';
  return cycles.map((c) => `(${c.map((x) => x + 1).join(' ')})`).join('');
}

/** Parity of a permutation: +1 if even, -1 if odd. */
export function permSign(p: readonly number[]): 1 | -1 {
  const cycles = disjointCycles(p);
  let transpositions = 0;
  for (const c of cycles) {
    transpositions += c.length - 1;
  }
  return transpositions % 2 === 0 ? 1 : -1;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

/** Order of a permutation (lcm of its cycle lengths). */
export function permOrder(p: readonly number[]): number {
  const cycles = disjointCycles(p);
  if (cycles.length === 0) return 1;
  return cycles.reduce((acc, c) => lcm(acc, c.length), 1);
}

/** Cycle type signature sorted descending (e.g. "2,2", "3", "5", "1"). */
export function cycleType(p: readonly number[]): string {
  const cycles = disjointCycles(p);
  if (cycles.length === 0) return '1';
  return cycles
    .map((c) => c.length)
    .sort((a, b) => b - a)
    .join(',');
}

