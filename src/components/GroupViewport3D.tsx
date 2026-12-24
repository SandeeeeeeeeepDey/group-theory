import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ThemeConfig } from '../config/theme.ts';
import { canonicalAxis } from '../core/math3d.ts';
import type {
  GroupDefinition,
  Mat3,
  SubgroupInstance,
  SymmetryElement,
  Vec3,
} from '../core/types.ts';

interface GroupViewport3DProps {
  group: GroupDefinition;
  subgroup: SubgroupInstance;
  activeElement: SymmetryElement;
  animationTrigger: number;
  showGhost: boolean;
  showAllSubgroupAxes: boolean;
  showFrames: boolean;
  theme: ThemeConfig;
}

/** Convert our row-major Mat3 into a Three.js Quaternion. */
function mat3ToQuaternion(m: Mat3): THREE.Quaternion {
  const m4 = new THREE.Matrix4().set(
    m[0][0], m[0][1], m[0][2], 0,
    m[1][0], m[1][1], m[1][2], 0,
    m[2][0], m[2][1], m[2][2], 0,
    0, 0, 0, 1,
  );
  return new THREE.Quaternion().setFromRotationMatrix(m4);
}

/** Smooth 3Blue1Brown-style cubic ease-in-out. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function toVec3(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v[0], v[1], v[2]);
}

/** Build a crisp high-DPI canvas sprite label for vertex numbers (1, 2, 3, 4). */
function createLabelSprite(text: string, color: string, accent: string, bg: string): THREE.Sprite {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft circle pill with crisp rim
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
  sprite.scale.set(0.28, 0.28, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** Build a cylinder mesh oriented along `dir` between `p1` and `p2`. */
function createRod(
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

/** Create a curved luminous arrow arc showing the rotation direction and sweep angle. */
function createRotationArc(
  axis: Vec3,
  angleLabel: string,
  angleRad: number,
  color: string,
  radius = 0.62,
): THREE.Group {
  const arcGroup = new THREE.Group();
  const k = toVec3(axis).normalize();

  // Signed angle from label so the arc arrows match "+120°" vs "−120°"
  const signedAngle = angleLabel.startsWith('−') || angleLabel.startsWith('-')
    ? -angleRad
    : angleRad;

  if (Math.abs(signedAngle) < 0.05) return arcGroup;

  // Orthonormal basis (u, v, k)
  const ref = Math.abs(k.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(ref, k).normalize();
  const v = new THREE.Vector3().crossVectors(k, u).normalize();

  const segments = 48;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (signedAngle * i) / segments;
    const p = new THREE.Vector3()
      .addScaledVector(u, Math.cos(theta) * radius)
      .addScaledVector(v, Math.sin(theta) * radius)
      .addScaledVector(k, 1.18);
    pts.push(p);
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

  return arcGroup;
}

/** Dispose geometries and materials recursively in a Three.js group. */
function clearGroup(obj: THREE.Group): void {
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

export function GroupViewport3D({
  group,
  subgroup,
  activeElement,
  animationTrigger,
  showGhost,
  showAllSubgroupAxes,
  showFrames,
  theme,
}: GroupViewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeConfig>(theme);
  themeRef.current = theme;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    ambient: THREE.AmbientLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    eqRingMat: THREE.MeshBasicMaterial;
    solidGroup: THREE.Group;
    ghostGroup: THREE.Group;
    axisGroup: THREE.Group;
    subgroupAxesGroup: THREE.Group;
    framesGroup: THREE.Group;
    targetQuat: THREE.Quaternion;
    startQuat: THREE.Quaternion;
    animStartMs: number;
    animating: boolean;
  } | null>(null);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(2.85, 2.05, 3.25);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.0;

    // Crisp 3-point mathematical lighting
    const ambient = new THREE.AmbientLight('#b8d0f0', 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#eef6ff', 1.35);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#58c4dd', 0.7);
    rimLight.position.set(-5, -3, -4);
    scene.add(rimLight);

    // Subtle faint reference coordinate grid circle on XZ plane
    const ringGeo = new THREE.RingGeometry(1.0, 1.008, 96);
    const eqRingMat = new THREE.MeshBasicMaterial({
      color: themeRef.current.colors.eqRingColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: themeRef.current.colors.eqRingOpacity,
    });
    const eqRing = new THREE.Mesh(ringGeo, eqRingMat);
    eqRing.rotation.x = Math.PI / 2;
    scene.add(eqRing);

    const solidGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    const axisGroup = new THREE.Group();
    const subgroupAxesGroup = new THREE.Group();
    const framesGroup = new THREE.Group();

    scene.add(ghostGroup);
    scene.add(subgroupAxesGroup);
    scene.add(solidGroup);
    scene.add(framesGroup);
    scene.add(axisGroup);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      ambient,
      keyLight,
      rimLight,
      eqRingMat,
      solidGroup,
      ghostGroup,
      axisGroup,
      subgroupAxesGroup,
      framesGroup,
      targetQuat: new THREE.Quaternion(),
      startQuat: new THREE.Quaternion(),
      animStartMs: 0,
      animating: false,
    };

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const state = sceneRefs.current;
      if (!state) return;

      if (state.animating) {
        const elapsed = now - state.animStartMs;
        const t = Math.min(elapsed / themeRef.current.motion.rotationDurationMs, 1);
        const eased = easeInOutCubic(t);
        state.solidGroup.quaternion.slerpQuaternions(
          state.startQuat,
          state.targetQuat,
          eased,
        );
        state.framesGroup.quaternion.copy(state.solidGroup.quaternion);
        if (t >= 1) {
          state.animating = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Update scene lights when theme changes
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;
    state.ambient.color.set(theme.colors.ambientLight);
    state.ambient.intensity = theme.colors.ambientIntensity;
    state.keyLight.color.set(theme.colors.keyLight);
    state.keyLight.intensity = theme.colors.keyIntensity;
    state.rimLight.color.set(theme.colors.rimLight);
    state.rimLight.intensity = theme.colors.rimIntensity;
    state.eqRingMat.color.set(theme.colors.eqRingColor);
    state.eqRingMat.opacity = theme.colors.eqRingOpacity;
  }, [theme]);

  // Rebuild polyhedron mesh, ghost wireframe, and optional frames when group, toggles, or theme change
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;

    const { solidGroup, ghostGroup, framesGroup } = state;
    const prevQuat = solidGroup.quaternion.clone();
    clearGroup(solidGroup);
    clearGroup(ghostGroup);
    clearGroup(framesGroup);

    const { geometry } = group;

    // 1. Solid translucent polyhedron faces
    const positions: number[] = [];
    for (const face of geometry.faces) {
      for (let i = 1; i < face.length - 1; i++) {
        const a = geometry.vertices[face[0]];
        const b = geometry.vertices[face[i]];
        const c = geometry.vertices[face[i + 1]];
        positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
    }
    const faceGeo = new THREE.BufferGeometry();
    faceGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    faceGeo.computeVertexNormals();

    const faceMat = new THREE.MeshPhysicalMaterial({
      color: theme.colors.solidFill,
      emissive: theme.colors.solidEmissive,
      roughness: theme.id === 'sketchbook' ? 0.72 : 0.35,
      metalness: theme.id === 'sketchbook' ? 0.0 : 0.15,
      transparent: true,
      opacity: theme.colors.solidOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    solidGroup.add(new THREE.Mesh(faceGeo, faceMat));

    // 2. Crisp edges (luminous cyan in 3B1B Dark, fountain-pen ink in Sketchbook)
    const edgeVerts: number[] = [];
    for (const [i, j] of geometry.edges) {
      const a = geometry.vertices[i];
      const b = geometry.vertices[j];
      edgeVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
    const edgeMat = new THREE.LineBasicMaterial({
      color: theme.colors.solidWire,
      transparent: true,
      opacity: theme.colors.solidWireOpacity,
    });
    solidGroup.add(new THREE.LineSegments(edgeGeo, edgeMat));

    // 3. Vertex spheres (+ crisp numeric labels for A₄)
    const sphereGeo = new THREE.SphereGeometry(group.id === 'a4' ? 0.055 : 0.036, 18, 18);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: theme.colors.vertexColor,
      emissive: theme.colors.vertexEmissive,
      emissiveIntensity: theme.colors.vertexEmissiveIntensity,
      roughness: 0.28,
    });
    geometry.vertices.forEach((v, idx) => {
      const p = toVec3(v);
      const sphere = new THREE.Mesh(sphereGeo, sphereMat.clone());
      sphere.position.copy(p);
      solidGroup.add(sphere);

      if (geometry.labelVertices) {
        const label = geometry.vertexLabels?.[idx] ?? String(idx + 1);
        const sprite = createLabelSprite(
          label,
          theme.colors.labelText,
          theme.colors.labelBorder,
          theme.colors.labelBg,
        );
        sprite.position.copy(p.clone().multiplyScalar(1.22));
        solidGroup.add(sprite);
      }
    });

    // 4. Optional ghost reference wireframe at identity orientation
    if (showGhost) {
      const ghostGeo = new THREE.BufferGeometry();
      ghostGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
      const ghostMat = new THREE.LineBasicMaterial({
        color: theme.colors.ghostWire,
        transparent: true,
        opacity: theme.colors.ghostWireOpacity,
      });
      ghostGroup.add(new THREE.LineSegments(ghostGeo, ghostMat));
    }

    // 5. Optional 5 orthogonal edge-midpoint frames (for A₅)
    if (showFrames && geometry.frames) {
      for (const frame of geometry.frames) {
        for (const ax of frame.axes) {
          const p = toVec3(ax).multiplyScalar(1.22);
          framesGroup.add(createRod(p.clone().negate(), p, 0.0085, frame.color, 0.68));
        }
      }
    }

    solidGroup.quaternion.copy(prevQuat);
    framesGroup.quaternion.copy(prevQuat);
  }, [group, showGhost, showFrames, theme]);

  // Rebuild subgroup's full set of distinct axes (toggleable overlay)
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;
    const { subgroupAxesGroup } = state;
    clearGroup(subgroupAxesGroup);

    if (!showAllSubgroupAxes) return;

    const seen = new Set<string>();
    const halfLen = group.geometry.axisHalfLength * 0.92;
    for (const id of subgroup.elementIds) {
      const el = group.elementMap.get(id);
      if (!el || el.order === 1) continue;
      const canon = canonicalAxis(el.axis);
      const key = canon.map((v) => v.toFixed(2)).join(',');
      if (seen.has(key)) continue;
      seen.add(key);

      const p = toVec3(canon).multiplyScalar(halfLen);
      const color = theme.axisColors[el.axisConstruction.kind];
      subgroupAxesGroup.add(createRod(p.clone().negate(), p, 0.008, color, 0.36));
    }
  }, [group, subgroup, showAllSubgroupAxes, theme]);

  // Rebuild active rotation axis, geometric construction anchors, and trigger animation
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;
    const { axisGroup, solidGroup, framesGroup } = state;
    clearGroup(axisGroup);

    const { axisConstruction } = activeElement;
    const axisColor = theme.axisColors[axisConstruction.kind];

    if (activeElement.order > 1) {
      const k = toVec3(activeElement.axis).normalize();
      const halfLen = group.geometry.axisHalfLength;
      const pNeg = k.clone().multiplyScalar(-halfLen);
      const pPos = k.clone().multiplyScalar(halfLen);

      // Luminous core axis rod
      axisGroup.add(createRod(pNeg, pPos, 0.017, axisColor, 0.96));
      // Soft outer glow sheath
      axisGroup.add(createRod(pNeg, pPos, 0.042, axisColor, theme.colors.axisGlowOpacity));

      // Subtle end cones
      const tipGeo = new THREE.ConeGeometry(0.055, 0.14, 20);
      const tipMat = new THREE.MeshBasicMaterial({ color: axisColor });
      const posTip = new THREE.Mesh(tipGeo, tipMat);
      posTip.position.copy(pPos);
      posTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), k);
      axisGroup.add(posTip);

      // Curved rotation direction arrow arc
      axisGroup.add(
        createRotationArc(
          activeElement.axis,
          activeElement.angleLabel,
          activeElement.angleRad,
          axisColor,
        ),
      );
    }

    // Highlight exact geometric anchor points (vertex, face centroid, edge midpoint)
    const anchorGeo = new THREE.SphereGeometry(0.068, 22, 22);
    for (const pt of axisConstruction.anchorPoints) {
      const anchorMesh = new THREE.Mesh(
        anchorGeo,
        new THREE.MeshBasicMaterial({ color: theme.colors.anchorHighlight }),
      );
      anchorMesh.position.copy(toVec3(pt));
      axisGroup.add(anchorMesh);

      // Halo around anchor
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 20, 20),
        new THREE.MeshBasicMaterial({
          color: theme.colors.anchorHighlight,
          transparent: true,
          opacity: theme.colors.anchorHaloOpacity,
        }),
      );
      halo.position.copy(toVec3(pt));
      axisGroup.add(halo);
    }

    // Highlight opposite edges (for edge-midpoint axes)
    if (axisConstruction.highlightEdges) {
      for (const [i, j] of axisConstruction.highlightEdges) {
        const a = toVec3(group.geometry.vertices[i]);
        const b = toVec3(group.geometry.vertices[j]);
        axisGroup.add(createRod(a, b, 0.028, theme.axisColors['edge-midpoint'], 0.95));
      }
    }

    // Highlight opposite / fixed triangular faces
    if (axisConstruction.highlightFaces) {
      for (const fIdx of axisConstruction.highlightFaces) {
        const face = group.geometry.faces[fIdx];
        if (!face) continue;
        const pos: number[] = [];
        for (let i = 1; i < face.length - 1; i++) {
          const a = group.geometry.vertices[face[0]];
          const b = group.geometry.vertices[face[i]];
          const c = group.geometry.vertices[face[i + 1]];
          pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        }
        const fGeo = new THREE.BufferGeometry();
        fGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const fMat = new THREE.MeshBasicMaterial({
          color: axisColor,
          transparent: true,
          opacity: theme.colors.faceHighlightOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        axisGroup.add(new THREE.Mesh(fGeo, fMat));
      }
    }

    // Animate polyhedron cleanly from identity → target symmetry rotation
    state.startQuat.identity();
    state.targetQuat.copy(mat3ToQuaternion(activeElement.matrix));
    solidGroup.quaternion.identity();
    framesGroup.quaternion.identity();
    state.animStartMs = performance.now();
    state.animating = activeElement.order > 1;
  }, [group, activeElement, animationTrigger, theme]);

  return <div ref={containerRef} className="stage-canvas" />;
}

