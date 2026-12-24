import type { Mat3, Vec3 } from './types.ts';

export const EPS = 1e-6;

export const IDENTITY_MAT3: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function normalize3(v: Vec3): Vec3 {
  const n = norm3(v);
  if (n < 1e-12) return [0, 0, 1];
  return [v[0] / n, v[1] / n, v[2] / n];
}

export function dist3(a: Vec3, b: Vec3): number {
  return norm3(sub3(a, b));
}

export function centroid3(points: readonly Vec3[]): Vec3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of points) {
    x += p[0];
    y += p[1];
    z += p[2];
  }
  const n = points.length || 1;
  return [x / n, y / n, z / n];
}

/** Multiply a 3×3 matrix by a 3D vector. */
export function mulMatVec3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

/** Multiply two 3×3 matrices. */
export function mulMat3(a: Mat3, b: Mat3): Mat3 {
  const row = (r: number): readonly [number, number, number] => [
    a[r][0] * b[0][0] + a[r][1] * b[1][0] + a[r][2] * b[2][0],
    a[r][0] * b[0][1] + a[r][1] * b[1][1] + a[r][2] * b[2][1],
    a[r][0] * b[0][2] + a[r][1] * b[1][2] + a[r][2] * b[2][2],
  ];
  return [row(0), row(1), row(2)];
}

/** Rodrigues' rotation formula: rotation matrix about unit axis `k` by `angleRad`. */
export function rotationMatrixFromAxisAngle(axis: Vec3, angleRad: number): Mat3 {
  const k = normalize3(axis);
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t = 1 - c;
  const [x, y, z] = k;

  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

/** Check whether two 3×3 matrices are equal within tolerance. */
export function mat3Equal(a: Mat3, b: Mat3, tol = 1e-4): boolean {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (Math.abs(a[r][c] - b[r][c]) > tol) return false;
    }
  }
  return true;
}

/** Check whether two unit vectors define the same undirected line through the origin. */
export function sameAxisLine(a: Vec3, b: Vec3, tol = 1e-4): boolean {
  return Math.abs(Math.abs(dot3(normalize3(a), normalize3(b))) - 1) < tol;
}

/**
 * Canonicalize an undirected axis direction so opposite vectors ±v collapse
 * cleanly to a single sign convention (first non-zero component positive).
 */
export function canonicalAxis(v: Vec3, tol = 1e-5): Vec3 {
  const u = normalize3(v);
  for (let i = 0; i < 3; i++) {
    if (Math.abs(u[i]) > tol) {
      return u[i] < 0 ? scale3(u, -1) : u;
    }
  }
  return u;
}

/** Format an angle in radians to a clean degree label such as "+120°" or "180°". */
export function formatAngleDegrees(rad: number): string {
  const deg = Math.round((rad * 180) / Math.PI);
  if (Math.abs(deg) === 0) return '0°';
  if (Math.abs(deg) === 180) return '180°';
  return deg > 0 ? `+${deg}°` : `${deg}°`;
}

