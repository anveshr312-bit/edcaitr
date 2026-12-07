'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import './Lanyard.css';

export type LanyardOrientation = 'portrait' | 'landscape';
export type LanyardFinish = 'glossy' | 'matte';
export type LanyardMetal = 'silver' | 'gold' | 'dark';

export interface LanyardProps {
  frontImage?: string;
  backImage?: string;
  strapImage?: string;
  strapColor?: string;
  cardColor?: string;
  orientation?: LanyardOrientation;
  finish?: LanyardFinish;
  metal?: LanyardMetal;
  size?: number;
  anchor?: [number, number];
  strapLength?: number;
  breeze?: boolean;
  interactive?: boolean;
  intro?: boolean;
  damping?: number;
  elasticity?: number;
  gravity?: number;
  className?: string;
  flipTrigger?: number;
  onFlipChange?: (isFlipped: boolean) => void;
}

const DRAG_THRESHOLD_PX = 6;
const STRAP_SEGMENTS = 22;

function createRoundedCardShape(width: number, height: number, radius: number, includeSlot: boolean): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.4, hh * 0.4);
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  if (includeSlot) {
    const slotW = width * 0.24;
    const slotH = height * 0.038;
    const slotY = hh - height * 0.068;
    const sr = slotH / 2;
    const hole = new THREE.Path();
    hole.moveTo(-slotW / 2 + sr, slotY - sr);
    hole.lineTo(slotW / 2 - sr, slotY - sr);
    hole.absarc(slotW / 2 - sr, slotY, sr, -Math.PI / 2, Math.PI / 2, false);
    hole.lineTo(-slotW / 2 + sr, slotY + sr);
    hole.absarc(-slotW / 2 + sr, slotY, sr, Math.PI / 2, (Math.PI * 3) / 2, false);
    shape.holes.push(hole);
  }

  return shape;
}

function createNormalizedFaceGeometry(width: number, height: number, radius: number): THREE.ShapeGeometry {
  const shape = createRoundedCardShape(width, height, radius, false);
  const geo = new THREE.ShapeGeometry(shape, 24);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + width / 2) / width;
    uvs[i * 2 + 1] = (y + height / 2) / height;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function getMetalPalette(metal: LanyardMetal) {
  if (metal === 'gold') {
    return { color: 0xd9b86c, metalness: 0.88, roughness: 0.24 };
  }
  if (metal === 'dark') {
    return { color: 0x3b3d42, metalness: 0.72, roughness: 0.34 };
  }
  return { color: 0xd6dbe2, metalness: 0.86, roughness: 0.24 };
}

/**
 * Interactive Three.js 3D Lanyard badge with Verlet strap chain,
 * metallic clasp assembly, drag-and-swing physics, and tap-to-flip faces.
 */
export const Lanyard: React.FC<LanyardProps> = ({
  frontImage = '/developer/front.png',
  backImage = '/developer/back.png',
  strapImage = '/developer/strap.png',
  strapColor = '#C51E2E',
  cardColor = '#141010',
  orientation = 'portrait',
  finish = 'glossy',
  metal = 'silver',
  size = 1,
  anchor = [0, 3.6],
  strapLength = 2.45,
  breeze = true,
  interactive = true,
  intro = true,
  damping = 0.94,
  elasticity = 0.22,
  gravity = 9.8,
  className = '',
  flipTrigger = 0,
  onFlipChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const anchorX = anchor[0];
  const anchorY = anchor[1];
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isHoveringCard, setIsHoveringCard] = useState(false);

  const flipTargetRef = useRef(0);
  const onFlipChangeRef = useRef(onFlipChange);
  onFlipChangeRef.current = onFlipChange;

  useEffect(() => {
    if (flipTrigger > 0) {
      setFlipped((prev) => {
        const next = !prev;
        flipTargetRef.current = next ? Math.PI : 0;
        onFlipChangeRef.current?.(next);
        return next;
      });
    }
  }, [flipTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const maxDpr = window.innerWidth < 768 ? 1.75 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = 'lanyard-canvas';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const width0 = container.clientWidth || 480;
    const height0 = container.clientHeight || 640;
    const camera = new THREE.PerspectiveCamera(38, width0 / height0, 0.1, 40);
    camera.position.set(0, -0.1, 8.8);

    const handleResize = () => {
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();

    // 3-point Dark Studio Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff5ed, 2.2);
    keyLight.position.set(2.8, 4.4, 5.2);
    scene.add(keyLight);

    const rimCrimson = new THREE.PointLight(0xc51e2e, 4.2, 12);
    rimCrimson.position.set(2.4, -1.2, 2.6);
    scene.add(rimCrimson);

    const rimCool = new THREE.DirectionalLight(0xd9e4ff, 0.95);
    rimCool.position.set(-3.2, 1.8, 3.0);
    scene.add(rimCool);

    // Dimensions
    const baseW = orientation === 'landscape' ? 2.25 : 1.72;
    const baseH = orientation === 'landscape' ? 1.6 : 2.42;
    const cardW = baseW * size;
    const cardH = baseH * size;
    const cardDepth = 0.044 * size;
    const cardRadius = 0.11 * size;

    const metalSpec = getMetalPalette(metal);
    const metalMaterial = new THREE.MeshStandardMaterial({
      color: metalSpec.color,
      metalness: metalSpec.metalness,
      roughness: metalSpec.roughness,
    });

    const cardBodyMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cardColor),
      metalness: 0.25,
      roughness: finish === 'glossy' ? 0.32 : 0.68,
    });

    const rimBodyMaterial = new THREE.MeshStandardMaterial({
      color: metalSpec.color,
      metalness: 0.78,
      roughness: 0.28,
    });

    // Badge Root Group pivoted right at top slot hole
    const badgePivot = new THREE.Group();
    scene.add(badgePivot);

    const cardHolder = new THREE.Group();
    // Slot sits near top center; drop card downward relative to clasp pivot
    const slotOffsetY = cardH / 2 - cardH * 0.068;
    cardHolder.position.set(0, -slotOffsetY - 0.14 * size, 0);
    badgePivot.add(cardHolder);

    // Card extruded body with authentic slot hole
    const bodyShape = createRoundedCardShape(cardW, cardH, cardRadius, true);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: cardDepth,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.012 * size,
      bevelThickness: 0.012 * size,
    });
    bodyGeo.translate(0, 0, -cardDepth / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, [cardBodyMaterial, rimBodyMaterial]);
    cardHolder.add(bodyMesh);

    // Load Front, Back & Strap Textures
    const loader = new THREE.TextureLoader();
    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    const frontTex = loader.load(frontImage);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAnisotropy;

    const backTex = loader.load(backImage);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAnisotropy;

    const strapTex = strapImage ? loader.load(strapImage) : null;
    if (strapTex) {
      strapTex.colorSpace = THREE.SRGBColorSpace;
      strapTex.wrapS = THREE.ClampToEdgeWrapping;
      strapTex.wrapT = THREE.RepeatWrapping;
      strapTex.repeat.set(1, 2.2);
      strapTex.anisotropy = maxAnisotropy;
    }

    const faceGeo = createNormalizedFaceGeometry(cardW * 0.992, cardH * 0.992, cardRadius * 0.96);
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: finish === 'glossy' ? 0.34 : 0.72,
      metalness: 0.06,
      clearcoat: finish === 'glossy' ? 0.62 : 0.08,
      clearcoatRoughness: finish === 'glossy' ? 0.24 : 0.6,
    });
    const frontMesh = new THREE.Mesh(faceGeo, frontMat);
    frontMesh.position.z = cardDepth / 2 + 0.014 * size;
    cardHolder.add(frontMesh);

    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      roughness: finish === 'glossy' ? 0.38 : 0.74,
      metalness: 0.06,
      clearcoat: finish === 'glossy' ? 0.55 : 0.08,
      clearcoatRoughness: 0.26,
    });
    const backMesh = new THREE.Mesh(faceGeo, backMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -(cardDepth / 2 + 0.014 * size);
    cardHolder.add(backMesh);

    // Metallic Clasp Assembly at top of card
    const claspGroup = new THREE.Group();
    claspGroup.position.set(0, -0.02 * size, 0);
    badgePivot.add(claspGroup);

    const ringGeo = new THREE.TorusGeometry(0.068 * size, 0.018 * size, 12, 24);
    const hookRing = new THREE.Mesh(ringGeo, metalMaterial);
    hookRing.position.set(0, -0.1 * size, 0);
    hookRing.rotation.y = Math.PI / 2;
    claspGroup.add(hookRing);

    const barrelGeo = new THREE.CylinderGeometry(0.042 * size, 0.048 * size, 0.13 * size, 16);
    const barrelMesh = new THREE.Mesh(barrelGeo, metalMaterial);
    barrelMesh.position.set(0, -0.01 * size, 0);
    claspGroup.add(barrelMesh);

    const clampGeo = new THREE.BoxGeometry(0.28 * size, 0.13 * size, 0.065 * size);
    const clampMesh = new THREE.Mesh(clampGeo, metalMaterial);
    clampMesh.position.set(0, 0.068 * size, 0);
    claspGroup.add(clampMesh);

    // Articulated Crimson Woven Strap Ribbon
    const strapWidth = 0.34 * size;
    const strapMat = new THREE.MeshStandardMaterial({
      color: strapTex ? new THREE.Color('#ffffff') : new THREE.Color(strapColor),
      map: strapTex,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const strapPositions = new Float32Array((STRAP_SEGMENTS + 1) * 2 * 3);
    const strapUvs = new Float32Array((STRAP_SEGMENTS + 1) * 2 * 2);
    const strapIndices: number[] = [];

    for (let i = 0; i <= STRAP_SEGMENTS; i++) {
      const v = i / STRAP_SEGMENTS;
      strapUvs[i * 4] = 0;
      strapUvs[i * 4 + 1] = 1 - v;
      strapUvs[i * 4 + 2] = 1;
      strapUvs[i * 4 + 3] = 1 - v;
      if (i < STRAP_SEGMENTS) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        strapIndices.push(a, c, b, b, c, d);
      }
    }

    const strapGeo = new THREE.BufferGeometry();
    strapGeo.setAttribute('position', new THREE.BufferAttribute(strapPositions, 3));
    strapGeo.setAttribute('uv', new THREE.BufferAttribute(strapUvs, 2));
    strapGeo.setIndex(strapIndices);
    const strapMesh = new THREE.Mesh(strapGeo, strapMat);
    scene.add(strapMesh);

    // Verlet Strap + Pendulum State
    const anchorVec = new THREE.Vector3(anchorX, anchorY, 0);
    const segLen = strapLength / STRAP_SEGMENTS;
    const nodes: THREE.Vector3[] = [];
    const prevNodes: THREE.Vector3[] = [];
    const introDropY = intro && !reducedMotion ? 1.4 : 0;
    const introOffsetX = intro && !reducedMotion ? 0.1 : 0;

    for (let i = 0; i <= STRAP_SEGMENTS; i++) {
      const frac = i / STRAP_SEGMENTS;
      const p = new THREE.Vector3(
        anchorVec.x + introOffsetX * frac,
        anchorVec.y - frac * strapLength + introDropY * frac * 0.4,
        0
      );
      nodes.push(p.clone());
      prevNodes.push(p.clone());
    }

    let angularVelZ = intro && !reducedMotion ? -0.35 : 0;
    let rotZ = intro && !reducedMotion ? -0.04 : 0;
    let rotX = intro && !reducedMotion ? 0.04 : 0;
    let flipCurrent = 0;
    let flipVelocity = 0;

    // Interactive Dragging & Raycasting
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitTargets = [bodyMesh, frontMesh, backMesh, claspGroup];

    let dragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let maxDragTravel = 0;
    const dragTarget = new THREE.Vector3();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    const setNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const hitBadge = (clientX: number, clientY: number) => {
      setNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      return raycaster.intersectObjects(hitTargets, true).length > 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      if (!hitBadge(e.clientX, e.clientY)) return;

      renderer.domElement.style.touchAction = 'none';
      dragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      maxDragTravel = 0;
      setIsDragging(true);

      setNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      raycaster.ray.intersectPlane(dragPlane, dragTarget);

      if (renderer.domElement.setPointerCapture) {
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure on synthetic pointers
        }
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!interactive || e.touches.length === 0) return;
      const touch = e.touches[0];
      if (hitBadge(touch.clientX, touch.clientY)) {
        e.preventDefault();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      if (dragging) {
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        maxDragTravel = Math.max(maxDragTravel, Math.hypot(dx, dy));

        setNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const intersection = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
          dragTarget.copy(intersection);
          dragTarget.y = Math.min(anchorVec.y - 0.65, dragTarget.y);
        }
      } else if (e.pointerType !== 'touch') {
        const over = hitBadge(e.clientX, e.clientY);
        setIsHoveringCard(over);
      }
    };

    const finishPointer = (e: PointerEvent) => {
      if (!dragging) return;
      renderer.domElement.style.touchAction = 'pan-y';
      dragging = false;
      setIsDragging(false);

      if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }

      // Distinguishes real click/tap vs drag (> 6px)
      if (maxDragTravel <= DRAG_THRESHOLD_PX) {
        setFlipped((prev) => {
          const next = !prev;
          flipTargetRef.current = next ? Math.PI : 0;
          flipVelocity += next ? 5.2 : -5.2;
          angularVelZ += next ? 0.65 : -0.65;
          onFlipChangeRef.current?.(next);
          return next;
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const tipIndex = STRAP_SEGMENTS;
      const dampFactor = THREE.MathUtils.clamp(damping, 0.8, 0.99);

      if (!reducedMotion) {
        // Verlet integration along strap nodes
        for (let i = 1; i <= tipIndex; i++) {
          const curr = nodes[i];
          const prev = prevNodes[i];
          const vx = (curr.x - prev.x) * dampFactor;
          const vy = (curr.y - prev.y) * dampFactor;
          const vz = (curr.z - prev.z) * dampFactor;

          prev.copy(curr);
          const breezeForce = breeze ? Math.sin(elapsed * 1.15 + i * 0.14) * 0.0022 : 0;
          curr.x += vx + breezeForce;
          curr.y += vy - gravity * dt * dt * 1.35;
          curr.z += vz * 0.92;
        }

        if (dragging) {
          const tip = nodes[tipIndex];
          const pullStrength = 0.28 + elasticity * 0.45;
          tip.x += (dragTarget.x - tip.x) * pullStrength;
          tip.y += (dragTarget.y + slotOffsetY * 0.72 - tip.y) * pullStrength;
          tip.z += (0.28 - tip.z) * 0.22;
        }

        // Distance constraint relaxation
        for (let iter = 0; iter < 10; iter++) {
          nodes[0].copy(anchorVec);
          for (let i = 0; i < tipIndex; i++) {
            const p1 = nodes[i];
            const p2 = nodes[i + 1];
            const delta = new THREE.Vector3().subVectors(p2, p1);
            const dist = delta.length() || 0.0001;
            const diff = (dist - segLen) / dist;
            if (i === 0) {
              p2.addScaledVector(delta, -diff);
            } else {
              p1.addScaledVector(delta, diff * 0.48);
              p2.addScaledVector(delta, -diff * 0.48);
            }
          }
        }
      }

      // Position card at tip node with pendulum tilt + gentle rotation
      const tip = nodes[tipIndex];
      const upper = nodes[tipIndex - 2] || nodes[0];
      const dx = tip.x - upper.x;
      const dy = tip.y - upper.y;
      const strapAngle = Math.atan2(dx, -dy);

      const springRotTarget = strapAngle * 0.75;
      const rotAccel = (springRotTarget - rotZ) * (18 + elasticity * 36) - angularVelZ * 4.2;
      angularVelZ += rotAccel * dt;
      rotZ += angularVelZ * dt;

      const targetTiltX = dragging ? THREE.MathUtils.clamp((tip.y - (anchorVec.y - strapLength)) * -0.18, -0.22, 0.22) : 0.025;
      rotX += (targetTiltX - rotX) * 0.12;

      // Damped spring flip rotation
      const flipForce = (flipTargetRef.current - flipCurrent) * 78 - flipVelocity * 11.5;
      flipVelocity += flipForce * dt;
      flipCurrent += flipVelocity * dt;

      badgePivot.position.copy(tip);
      badgePivot.rotation.set(rotX, flipCurrent, rotZ);

      // Update ribbon mesh vertices with smoothed tangents so edges are silky smooth
      const halfW = strapWidth / 2;
      const posAttr = strapGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= STRAP_SEGMENTS; i++) {
        const p = nodes[i];
        const nextP = nodes[Math.min(i + 2, STRAP_SEGMENTS)];
        const prevP = nodes[Math.max(i - 2, 0)];
        const tan = new THREE.Vector3().subVectors(nextP, prevP);
        if (tan.lengthSq() < 1e-6) tan.set(0, -1, 0);
        tan.normalize();
        const cardTwist = (i / STRAP_SEGMENTS) * Math.sin(flipCurrent) * 0.22;
        const side = new THREE.Vector3(-tan.y, tan.x, cardTwist).normalize().multiplyScalar(halfW);

        posAttr.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z);
        posAttr.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z);
      }
      posAttr.needsUpdate = true;
      strapGeo.computeVertexNormals();

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
      frontTex.dispose();
      backTex.dispose();
      strapTex?.dispose();
      bodyGeo.dispose();
      faceGeo.dispose();
      strapGeo.dispose();
      ringGeo.dispose();
      barrelGeo.dispose();
      clampGeo.dispose();
      frontMat.dispose();
      backMat.dispose();
      strapMat.dispose();
      metalMaterial.dispose();
      cardBodyMaterial.dispose();
      rimBodyMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    anchorX,
    anchorY,
    backImage,
    breeze,
    cardColor,
    damping,
    elasticity,
    finish,
    frontImage,
    gravity,
    interactive,
    intro,
    metal,
    orientation,
    size,
    strapColor,
    strapImage,
    strapLength,
  ]);

  if (webglUnavailable) {
    return (
      <div className={`lanyard-stage ${className}`} role="region" aria-label="Interactive Developer Credential">
        <div className="lanyard-fallback">
          <div
            className="lanyard-fallback__strap"
            style={{
              backgroundColor: strapColor,
              backgroundImage: strapImage ? `url(${strapImage})` : undefined,
            }}
          />
          <div className="lanyard-fallback__clasp" />
          <button
            type="button"
            onClick={() => {
              const next = !flipped;
              setFlipped(next);
              onFlipChangeRef.current?.(next);
            }}
            aria-label={flipped ? 'Show credential front side' : 'Flip credential to inspect backend stack'}
            className="lanyard-fallback__card-wrap bg-transparent border-0 p-0"
          >
            <div className="lanyard-fallback__card" data-flipped={flipped}>
              <div className="lanyard-fallback__face">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={frontImage} alt="Anvesh Rathore — EDC Acropolis Developer Card" />
              </div>
              <div className="lanyard-fallback__face lanyard-fallback__face--back">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={backImage} alt="Behind the Platform — Technical Architecture Card" />
              </div>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={interactive ? 0 : undefined}
      role="button"
      aria-label="Interactive 3D developer lanyard badge. Drag to swing, or press Enter or tap to flip."
      onKeyDown={(e) => {
        if (interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setFlipped((prev) => {
            const next = !prev;
            flipTargetRef.current = next ? Math.PI : 0;
            onFlipChangeRef.current?.(next);
            return next;
          });
        }
      }}
      data-dragging={isDragging}
      data-flipped={flipped}
      style={{
        cursor: interactive ? (isDragging ? 'grabbing' : isHoveringCard ? 'grab' : 'default') : 'default',
      }}
      className={`lanyard-stage focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C51E2E]/60 rounded-2xl ${className}`}
    />
  );
};

export default Lanyard;
