import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ThemeConfig } from '../config/theme.ts';
import { getAxisFamilyDistinctAxes, signedAngleRad } from '../core/axisPatterns.ts';
import { canonicalAxis } from '../core/math3d.ts';
import type {
  GroupDefinition,
  SubgroupInstance,
  SymmetryElement,
  ViewMode,
} from '../core/types.ts';
import {
  clearGroup,
  createInPlaceMotionGuide,
  createLabelSprite,
  createPatternBadgeSprite,
  createPatternPathSegment,
  createRod,
  createRotationArc,
  easeInOutCubic,
  mat3ToQuaternion,
  toVec3,
  type BadgeEmphasis,
} from './viewport/sceneBuilders.ts';

export type FrameSelection = 'none' | 'all' | number;

interface GroupViewport3DProps {
  group: GroupDefinition;
  subgroup: SubgroupInstance;
  subgroupElements: readonly SymmetryElement[];
  activeElement: SymmetryElement;
  animationTrigger: number;
  viewMode: ViewMode;
  showGhost: boolean;
  showAllSubgroupAxes: boolean;
  showPatternGuides: boolean;
  showVertexLabels: boolean;
  frameSelection: FrameSelection;
  theme: ThemeConfig;
}

export function GroupViewport3D({
  group,
  subgroup,
  subgroupElements,
  activeElement,
  animationTrigger,
  viewMode,
  showGhost,
  showAllSubgroupAxes,
  showPatternGuides,
  showVertexLabels,
  frameSelection,
  theme,
}: GroupViewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeConfig>(theme);
  themeRef.current = theme;
  const viewModeRef = useRef<ViewMode>(viewMode);
  viewModeRef.current = viewMode;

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
    vertexLabelsGroup: THREE.Group;
    ghostGroup: THREE.Group;
    axisGroup: THREE.Group;
    patternGroup: THREE.Group;
    motionGroup: THREE.Group;
    subgroupAxesGroup: THREE.Group;
    framesGroup: THREE.Group;
    vertexLabelItems: { sprite: THREE.Sprite; homePos: THREE.Vector3 }[];
    targetQuat: THREE.Quaternion;
    startQuat: THREE.Quaternion;
    animStartMs: number;
    animating: boolean;
    sweepStartMs: number;
    sweeping: boolean;
    motionUpdaters: ((progress: number) => void)[];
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
    const vertexLabelsGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    const axisGroup = new THREE.Group();
    const patternGroup = new THREE.Group();
    const motionGroup = new THREE.Group();
    const subgroupAxesGroup = new THREE.Group();
    const framesGroup = new THREE.Group();

    scene.add(ghostGroup);
    scene.add(subgroupAxesGroup);
    scene.add(patternGroup);
    scene.add(solidGroup);
    scene.add(framesGroup);
    scene.add(motionGroup);
    scene.add(axisGroup);
    scene.add(vertexLabelsGroup);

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
      vertexLabelsGroup,
      ghostGroup,
      axisGroup,
      patternGroup,
      motionGroup,
      subgroupAxesGroup,
      framesGroup,
      vertexLabelItems: [],
      targetQuat: new THREE.Quaternion(),
      startQuat: new THREE.Quaternion(),
      animStartMs: 0,
      animating: false,
      sweepStartMs: 0,
      sweeping: false,
      motionUpdaters: [],
    };

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const state = sceneRefs.current;
      if (!state) return;

      if (viewModeRef.current === 'referential' && state.animating) {
        const elapsed = now - state.animStartMs;
        const t = Math.max(0, Math.min(elapsed / themeRef.current.motion.rotationDurationMs, 1));
        const eased = easeInOutCubic(t);
        state.solidGroup.quaternion.slerpQuaternions(
          state.startQuat,
          state.targetQuat,
          eased,
        );
        state.framesGroup.quaternion.copy(state.solidGroup.quaternion);
        state.vertexLabelsGroup.quaternion.copy(state.solidGroup.quaternion);
        if (t >= 1) {
          state.animating = false;
        }
      }

      if (viewModeRef.current === 'fixed' && state.sweeping) {
        const elapsed = now - state.sweepStartMs;
        const t = Math.max(0, Math.min(elapsed / themeRef.current.motion.fixedSweepDurationMs, 1));
        const eased = easeInOutCubic(t);
        for (const update of state.motionUpdaters) {
          update(eased);
        }
        if (t >= 1) {
          state.sweeping = false;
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

  // Re-aim camera gently toward the reference north-pole corner when switching groups
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;
    if (group.id === 'a5') {
      state.camera.position.set(0.35, 2.55, 4.05);
    } else {
      state.camera.position.set(2.85, 2.05, 3.25);
    }
    state.controls.target.set(0, 0, 0);
    state.controls.update();
  }, [group.id]);

  // Rebuild polyhedron mesh, ghost wireframe, and optional frames when group, toggles, or theme change
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;

    const { solidGroup, vertexLabelsGroup, ghostGroup, framesGroup } = state;
    const prevQuat = solidGroup.quaternion.clone();
    clearGroup(solidGroup);
    clearGroup(vertexLabelsGroup);
    clearGroup(ghostGroup);
    clearGroup(framesGroup);
    state.vertexLabelItems = [];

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

      if (showVertexLabels) {
        const label = geometry.vertexLabels?.[idx] ?? String(idx + 1);
        const sprite = createLabelSprite(
          label,
          theme.colors.labelText,
          theme.colors.labelBorder,
          theme.colors.labelBg,
          group.id === 'a4' ? 0.28 : 0.2,
        );
        const homePos = p.clone().multiplyScalar(group.id === 'a4' ? 1.22 : 1.15);
        sprite.position.copy(homePos);
        vertexLabelsGroup.add(sprite);
        state.vertexLabelItems.push({ sprite, homePos });
      }
    });

    // 4. Optional ghost reference wireframe at identity orientation (only needed in Referential mode)
    if (viewMode === 'referential' && showGhost) {
      const ghostGeo = new THREE.BufferGeometry();
      ghostGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
      const ghostMat = new THREE.LineBasicMaterial({
        color: theme.colors.ghostWire,
        transparent: true,
        opacity: theme.colors.ghostWireOpacity,
      });
      ghostGroup.add(new THREE.LineSegments(ghostGeo, ghostMat));
    }

    // 5. Optional 5 orthogonal edge-midpoint frames (for A₅): all, single frame #1..#5, or none
    if (frameSelection !== 'none' && geometry.frames) {
      const framesToDraw =
        frameSelection === 'all'
          ? geometry.frames
          : geometry.frames.filter((f) => f.label === frameSelection);
      const isSingle = frameSelection !== 'all';
      const dotGeo = isSingle ? new THREE.SphereGeometry(0.032, 12, 12) : null;

      for (const frame of framesToDraw) {
        for (const ax of frame.axes) {
          const p = toVec3(ax).multiplyScalar(isSingle ? 1.32 : 1.22);
          framesGroup.add(
            createRod(
              p.clone().negate(),
              p,
              isSingle ? 0.014 : 0.0085,
              frame.color,
              isSingle ? 0.92 : 0.68,
            ),
          );
          if (dotGeo) {
            const dotMat = new THREE.MeshBasicMaterial({ color: frame.color });
            const posDot = new THREE.Mesh(dotGeo, dotMat);
            posDot.position.copy(p);
            framesGroup.add(posDot);
            const negDot = new THREE.Mesh(dotGeo, dotMat.clone());
            negDot.position.copy(p.clone().negate());
            framesGroup.add(negDot);
          }
        }
      }
    }

    if (viewMode === 'fixed') {
      solidGroup.quaternion.identity();
      framesGroup.quaternion.identity();
      vertexLabelsGroup.quaternion.identity();
    } else {
      solidGroup.quaternion.copy(prevQuat);
      framesGroup.quaternion.copy(prevQuat);
      vertexLabelsGroup.quaternion.copy(prevQuat);
    }
  }, [group, viewMode, showGhost, showVertexLabels, frameSelection, theme]);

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

  // Rebuild active rotation axis, family pattern constellation, in-place motion guide, and mode behavior
  useEffect(() => {
    const state = sceneRefs.current;
    if (!state) return;
    const { axisGroup, patternGroup, motionGroup, solidGroup, framesGroup } = state;
    clearGroup(axisGroup);
    clearGroup(patternGroup);
    clearGroup(motionGroup);
    state.motionUpdaters = [];

    const { axisConstruction } = activeElement;
    const axisColor = theme.axisColors[axisConstruction.kind];
    const signedAngle = signedAngleRad(activeElement);
    const halfLen = group.geometry.axisHalfLength;

    // ── Fixed mode: draw full axis-family constellation + clockwise pattern path ──
    if (viewMode === 'fixed' && showPatternGuides && activeElement.order > 1) {
      const familyAxes = getAxisFamilyDistinctAxes(subgroupElements, axisConstruction.kind);
      const rodLen = halfLen * 0.9;
      const badgeLen = halfLen * 0.98;
      const dotGeo = new THREE.SphereGeometry(0.026, 12, 12);

      const pathNodes: THREE.Vector3[] = [];

      for (const axEntry of familyAxes) {
        const isCurrent = axEntry.axisId === activeElement.pattern.axisId;
        const pole = toVec3(axEntry.pole).normalize();
        const rodEnd = pole.clone().multiplyScalar(rodLen);

        pathNodes.push(rodEnd.clone());

        if (!isCurrent) {
          const rodOpacity = theme.colors.familyAxisSubpatternOpacity * 0.65;
          patternGroup.add(createRod(rodEnd.clone().negate(), rodEnd, 0.0075, axisColor, rodOpacity));

          // Small endpoint dots showing both poles of every sibling axis in the family
          const dotMat = new THREE.MeshBasicMaterial({
            color: axisColor,
            transparent: true,
            opacity: 0.56,
          });
          const posDot = new THREE.Mesh(dotGeo, dotMat);
          posDot.position.copy(rodEnd);
          patternGroup.add(posDot);
          const negDot = new THREE.Mesh(dotGeo, dotMat.clone());
          negDot.position.copy(rodEnd.clone().negate());
          patternGroup.add(negDot);
        }

        const emphasis: BadgeEmphasis = isCurrent ? 'active' : 'subpattern';
        const badgePos = pole.clone().multiplyScalar(isCurrent ? halfLen * 1.15 : badgeLen);
        const badge = createPatternBadgeSprite(
          String(axEntry.familyIndex),
          axisColor,
          emphasis,
          theme,
        );
        badge.position.copy(badgePos);
        patternGroup.add(badge);
      }

      // Connect consecutive poles smoothly in clockwise polar order (1 → 2 → 3 → ...)
      if (pathNodes.length >= 2) {
        for (let i = 0; i < pathNodes.length - 1; i++) {
          patternGroup.add(
            createPatternPathSegment(
              pathNodes[i],
              pathNodes[i + 1],
              axisColor,
              Math.min(theme.colors.patternPathOpacity * 1.25, 0.78),
              false,
            ),
          );
        }
      }
    }

    if (activeElement.order > 1) {
      const k = toVec3(activeElement.axis).normalize();
      const pNeg = k.clone().multiplyScalar(-halfLen);
      const pPos = k.clone().multiplyScalar(halfLen);

      // Luminous core axis rod
      axisGroup.add(createRod(pNeg, pPos, 0.017, axisColor, 0.96));
      // Soft outer glow sheath
      axisGroup.add(createRod(pNeg, pPos, 0.042, axisColor, theme.colors.axisGlowOpacity));

      // Subtle end cone
      const tipGeo = new THREE.ConeGeometry(0.055, 0.14, 20);
      const tipMat = new THREE.MeshBasicMaterial({ color: axisColor });
      const posTip = new THREE.Mesh(tipGeo, tipMat);
      posTip.position.copy(pPos);
      posTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), k);
      axisGroup.add(posTip);

      // Curved rotation direction arrow arc (with traveling bead in Fixed mode)
      const arcGuide = createRotationArc(
        activeElement.axis,
        signedAngle,
        axisColor,
        0.62,
        1.18,
        viewMode === 'fixed' ? theme.colors.anchorHighlight : undefined,
      );
      axisGroup.add(arcGuide.group);
      if (viewMode === 'fixed') {
        state.motionUpdaters.push(arcGuide.update);
      }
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

    if (viewMode === 'fixed') {
      // Lock solid + frames at home orientation; animate vertex labels + orbital tracer beads
      solidGroup.quaternion.identity();
      framesGroup.quaternion.identity();
      state.vertexLabelsGroup.quaternion.identity();
      state.animating = false;

      // Reset vertex labels to their home corners before starting the sweep
      for (const item of state.vertexLabelItems) {
        item.sprite.position.copy(item.homePos);
      }

      if (activeElement.order > 1) {
        const k = toVec3(activeElement.axis).normalize();
        const labelItems = state.vertexLabelItems;
        state.motionUpdaters.push((progress: number) => {
          const theta = signedAngle * progress;
          for (const item of labelItems) {
            item.sprite.position.copy(item.homePos).applyAxisAngle(k, theta);
          }
        });

        const orbitGuide = createInPlaceMotionGuide(
          group,
          activeElement,
          signedAngle,
          axisColor,
          theme,
        );
        motionGroup.add(orbitGuide.group);
        state.motionUpdaters.push(orbitGuide.update);
        state.sweepStartMs = performance.now();
        state.sweeping = true;
      } else {
        state.sweeping = false;
      }
    } else {
      // Referential mode: animate polyhedron cleanly from identity → target symmetry rotation
      state.sweeping = false;
      for (const item of state.vertexLabelItems) {
        item.sprite.position.copy(item.homePos);
      }
      state.startQuat.identity();
      state.targetQuat.copy(mat3ToQuaternion(activeElement.matrix));
      solidGroup.quaternion.identity();
      framesGroup.quaternion.identity();
      state.vertexLabelsGroup.quaternion.identity();
      state.animStartMs = performance.now();
      state.animating = activeElement.order > 1;
    }
  }, [group, subgroupElements, activeElement, animationTrigger, viewMode, showPatternGuides, showVertexLabels, theme]);

  return <div ref={containerRef} className="stage-canvas" />;
}

