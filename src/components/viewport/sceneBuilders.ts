/**
 * Modular Three.js geometry and animation builders for the 3D symmetry viewport.
 *
 * Isolating mesh construction, sprite rendering, and in-place orbital motion
 * guides here keeps `GroupViewport3D.tsx` focused on scene lifecycle and mode
 * orchestration — making visual tweaks easy for teammates.
 */
import * as THREE from 'three';
import { contrastingInk, type ThemeConfig } from '../../config/theme.ts';
import type { GroupDefinition, Mat3, SymmetryElement, Vec3 } from '../../core/types.ts';

/** Convert our row-major Mat3 into a Three.js Quaternion. */
export function mat3ToQuaternion(m: Mat3): THREE.Quaternion {
  const m4 = new THREE.Matrix4().set(
    m[0][0], m[0][1], m[0][2], 0,
    m[1][0], m[1][1], m[1][2], 0,
    m[2][0], m[2][1], m[2][2], 0,
    0, 0, 0, 1,
  );
  return new THREE.Quaternion().setFromRotationMatrix(m4);
}

/** Smooth 3Blue1Brown-style cubic ease-in-out. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function toVec3(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v[0], v[1], v[2]);
}

/** Dispose geometries, materials, and canvas textures recursively in a Three.js group. */
export function clearGroup(obj: THREE.Group): void {
  while (obj.children.length > 0) {
    const child = obj.children[0];
    obj.remove(child);
    child.traverse((node) => {
      if (node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Sprite) {
        if ('geometry' in node && node.geometry) node.geometry.dispose();
        const mat = node.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          if (mat instanceof THREE.SpriteMaterial && mat.map) mat.map.dispose();
          mat.dispose();
        }
      }
    });
  }
}

/** Build a crisp high-DPI canvas sprite label for vertex numbers (1, 2, 3, 4). */
export function createLabelSprite(
  text: string,
  color: string,
  accent: string,
  bg: string,
  scale = 0.28,
): THREE.Sprite {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.font = '600 54px "JetBrains Mono", monospace';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export type BadgeEmphasis = 'active' | 'subpattern' | 'muted';

/**
 * Build a compact numbered badge marking an axis's position inside its family
 * pattern (e.g. 1..6 for vertex pairs, 1..10 for face pairs, 1..15 for edges).
 */
export function createPatternBadgeSprite(
  label: string,
  axisColor: string,
  emphasis: BadgeEmphasis,
  theme: ThemeConfig,
): THREE.Sprite {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const isActive = emphasis === 'active';
  const isSub = emphasis === 'subpattern';
  const radius = isActive ? 46 : isSub ? 41 : 36;

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
  ctx.fillStyle = isActive ? axisColor : theme.colors.patternBadgeBg;
  ctx.fill();

  ctx.lineWidth = isActive ? 6 : isSub ? 5 : 3;
  ctx.strokeStyle = isActive ? theme.colors.anchorHighlight : axisColor;
  ctx.stroke();

  const fontSize = label.length >= 2 ? 46 : 54;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isActive ? contrastingInk(axisColor) : theme.colors.patternBadgeText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, size / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: isActive ? 1 : isSub ? 0.92 : 0.56,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  const scale = isActive ? 0.24 : isSub ? 0.19 : 0.15;
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = isActive ? 28 : isSub ? 24 : 21;
  return sprite;
}

/** Build a cylinder mesh oriented between `p1` and `p2`. */
export function createRod(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  color: string,
  opacity = 1,
): THREE.Mesh {
  const diff = new THREE.Vector3().subVectors(p2, p1);
  const length = diff.length();
  const geo = new THREE.CylinderGeometry(radius, radius, length, 20, 1);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
  if (length > 1e-6) {
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      diff.clone().normalize(),
    );
  }
  return mesh;
}

/**
 * Draw a delicate connecting line between consecutive axis poles so the eye
 * can follow the spatial traversal pattern at a glance.
 */
export function createPatternPathSegment(
  from: THREE.Vector3,
  to: THREE.Vector3,
  color: string,
  opacity: number,
  dashed: boolean,
): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  if (dashed) {
    const mat = new THREE.LineDashedMaterial({
      color,
      transparent: true,
      opacity,
      dashSize: 0.08,
      gapSize: 0.06,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.Line(geo, mat);
}

/** Build an orthonormal basis `(u, v, k)` for a unit axis `k`. */
function axisBasis(axis: Vec3): { u: THREE.Vector3; v: THREE.Vector3; k: THREE.Vector3 } {
  const k = toVec3(axis).normalize();
  const ref = Math.abs(k.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(ref, k).normalize();
  const v = new THREE.Vector3().crossVectors(k, u).normalize();
  return { u, v, k };
}

export interface AnimatedGuide {
  group: THREE.Group;
  /** Advance animated tracer beads along their exact orbits (`progress` in [0, 1]). */
  update: (progress: number) => void;
}

/**
 * Create a curved luminous arrow arc showing rotation direction and sweep angle,
 * plus an optional traveling bead for Fixed mode.
 */
export function createRotationArc(
  axis: Vec3,
  signedAngle: number,
  color: string,
  radius = 0.62,
  arcOffset = 1.18,
  beadColor?: string,
): AnimatedGuide {
  const arcGroup = new THREE.Group();
  if (Math.abs(signedAngle) < 0.05) {
    return { group: arcGroup, update: () => {} };
  }

  const { u, v, k } = axisBasis(axis);
  const pointAt = (theta: number) =>
    new THREE.Vector3()
      .addScaledVector(u, Math.cos(theta) * radius)
      .addScaledVector(v, Math.sin(theta) * radius)
      .addScaledVector(k, arcOffset);

  const segments = 48;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    pts.push(pointAt((signedAngle * i) / segments));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.016, 8, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.95,
  });
  arcGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

  // Arrowhead cone at the tip of the arc
  const endPt = pts[pts.length - 1];
  const prevPt = pts[pts.length - 2];
  const tangent = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
  const coneGeo = new THREE.ConeGeometry(0.05, 0.13, 16);
  const coneMat = new THREE.MeshBasicMaterial({ color });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.copy(endPt);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  arcGroup.add(cone);

  if (!beadColor) {
    return { group: arcGroup, update: () => {} };
  }

  const bead = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 16, 16),
    new THREE.MeshBasicMaterial({ color: beadColor }),
  );
  bead.position.copy(pointAt(0));
  arcGroup.add(bead);

  return {
    group: arcGroup,
    update: (progress: number) => {
      bead.position.copy(pointAt(signedAngle * progress));
    },
  };
}

/** Collect vertex indices adjacent to `vIdx` in the polyhedron edge graph. */
function neighborVertices(group: GroupDefinition, vIdx: number): number[] {
  const neighbors: number[] = [];
  for (const [a, b] of group.geometry.edges) {
    if (a === vIdx) neighbors.push(b);
    else if (b === vIdx) neighbors.push(a);
  }
  return neighbors;
}

/**
 * Create an in-place orbital motion guide for Fixed mode.
 *
 * Instead of spinning the whole polyhedron away from its home orientation, this
 * draws the exact circular orbits of the affected vertices/edges around the
 * active axis and animates glowing tracer beads from start → target positions.
 * Works purely from geometry + axis + angle for any polyhedron group.
 */
export function createInPlaceMotionGuide(
  group: GroupDefinition,
  element: SymmetryElement,
  signedAngle: number,
  axisColor: string,
  theme: ThemeConfig,
): AnimatedGuide {
  const guideGroup = new THREE.Group();
  if (element.order <= 1 || Math.abs(signedAngle) < 0.05) {
    return { group: guideGroup, update: () => {} };
  }

  const k = toVec3(element.axis).normalize();
  const { axisConstruction } = element;

  // Gather vertex index rings whose orbits illustrate this symmetry action
  const orbitRings: number[][] = [];
  if (axisConstruction.kind === 'edge-midpoint' && axisConstruction.highlightEdges) {
    for (const [a, b] of axisConstruction.highlightEdges) {
      orbitRings.push([a, b]);
    }
  } else if (axisConstruction.kind === 'vertex-to-face' && axisConstruction.highlightFaces) {
    for (const fIdx of axisConstruction.highlightFaces) {
      const face = group.geometry.faces[fIdx];
      if (face) orbitRings.push([...face]);
    }
  } else if (axisConstruction.kind === 'face-to-face' && axisConstruction.highlightFaces) {
    for (const fIdx of axisConstruction.highlightFaces) {
      const face = group.geometry.faces[fIdx];
      if (face) orbitRings.push([...face]);
    }
  } else if (axisConstruction.kind === 'vertex-to-vertex' && axisConstruction.highlightVertices) {
    for (const vIdx of axisConstruction.highlightVertices) {
      const ring = neighborVertices(group, vIdx);
      if (ring.length >= 3) orbitRings.push(ring);
    }
  }

  interface OrbitBead {
    mesh: THREE.Mesh;
    startPos: THREE.Vector3;
  }
  const beads: OrbitBead[] = [];
  const startDotGeo = new THREE.SphereGeometry(0.025, 12, 12);
  const beadGeo = new THREE.SphereGeometry(0.04, 16, 16);

  for (const ring of orbitRings) {
    if (ring.length === 0) continue;
    const sample = toVec3(group.geometry.vertices[ring[0]]);
    const axialHeight = sample.dot(k);
    const radial = sample.clone().addScaledVector(k, -axialHeight);
    const radius = radial.length();
    if (radius < 1e-4) continue;

    // 1. Subtle dashed circumcircle ring perpendicular to the axis
    const u = radial.clone().normalize();
    const v = new THREE.Vector3().crossVectors(k, u).normalize();
    const center = k.clone().multiplyScalar(axialHeight);
    const ringPts: THREE.Vector3[] = [];
    const ringSegs = 64;
    for (let i = 0; i <= ringSegs; i++) {
      const theta = (Math.PI * 2 * i) / ringSegs;
      ringPts.push(
        center
          .clone()
          .addScaledVector(u, Math.cos(theta) * radius)
          .addScaledVector(v, Math.sin(theta) * radius),
      );
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineDashedMaterial({
      color: axisColor,
      transparent: true,
      opacity: theme.colors.motionRingOpacity,
      dashSize: 0.055,
      gapSize: 0.045,
      depthWrite: false,
    });
    const ringLine = new THREE.Line(ringGeo, ringMat);
    ringLine.computeLineDistances();
    guideGroup.add(ringLine);

    // 2. Curved sweep trail + traveling bead for each vertex on the ring
    for (const vIdx of ring) {
      const startPos = toVec3(group.geometry.vertices[vIdx]);
      const localRadial = startPos.clone().addScaledVector(k, -startPos.dot(k));
      const arcSegs = 22;
      const arcPts: THREE.Vector3[] = [];
      for (let i = 0; i <= arcSegs; i++) {
        const theta = (signedAngle * i) / arcSegs;
        const rotated = localRadial.clone().applyAxisAngle(k, theta);
        arcPts.push(k.clone().multiplyScalar(startPos.dot(k)).add(rotated));
      }

      const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
      const arcMat = new THREE.LineBasicMaterial({
        color: theme.colors.anchorHighlight,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      guideGroup.add(new THREE.Line(arcGeo, arcMat));

      // Small origin dot marking where the vertex sits at identity
      const startDot = new THREE.Mesh(
        startDotGeo,
        new THREE.MeshBasicMaterial({
          color: axisColor,
          transparent: true,
          opacity: 0.78,
        }),
      );
      startDot.position.copy(startPos);
      guideGroup.add(startDot);

      // Luminous traveling tracer bead
      const beadMesh = new THREE.Mesh(
        beadGeo,
        new THREE.MeshBasicMaterial({
          color: theme.colors.anchorHighlight,
        }),
      );
      beadMesh.position.copy(startPos);
      guideGroup.add(beadMesh);
      beads.push({ mesh: beadMesh, startPos });
    }
  }

  return {
    group: guideGroup,
    update: (progress: number) => {
      const theta = signedAngle * progress;
      for (const { mesh, startPos } of beads) {
        mesh.position.copy(startPos).applyAxisAngle(k, theta);
      }
    },
  };
}
