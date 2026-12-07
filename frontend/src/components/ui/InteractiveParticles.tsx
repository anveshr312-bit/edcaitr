'use client';

import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { cn } from '../../lib/utils';

const SIMPLEX_2D = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
`;

const VERT = /* glsl */ `
precision highp float;

attribute float pindex;
attribute vec3 position;
attribute vec3 offset;
attribute vec2 uv;
attribute float angle;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

uniform float uTime;
uniform float uRandom;
uniform float uDepth;
uniform float uSize;
uniform vec2 uTextureSize;
uniform sampler2D uTexture;
uniform sampler2D uTouch;

varying vec2 vPUv;
varying vec2 vUv;

${SIMPLEX_2D}

float random(float n) {
  return fract(sin(n) * 43758.5453123);
}

void main() {
  vUv = uv;

  vec2 puv = offset.xy / uTextureSize;
  vPUv = puv;

  vec4 colA = texture2D(uTexture, puv);
  // Use perceptual peak channel so vivid red/blue strokes stay just as bright & dense as white
  float peak = max(colA.r, max(colA.g, colA.b));
  float lum = colA.r * 0.21 + colA.g * 0.71 + colA.b * 0.07;
  float strength = mix(lum, peak, 0.78);

  vec3 displaced = offset;
  displaced.xy += vec2(random(pindex) - 0.5, random(offset.x + pindex) - 0.5) * uRandom;
  float rndz = (random(pindex) - 0.35) + snoise(vec2(pindex * 0.12, uTime * 0.18)) * 0.65;
  displaced.z += rndz * (random(pindex) * 2.0 * uDepth);
  displaced.xy -= uTextureSize * 0.5;

  float t = texture2D(uTouch, puv).r;
  displaced.z += t * 28.0 * (0.4 + abs(rndz));
  displaced.x += cos(angle) * t * 22.0 * (0.5 + random(pindex));
  displaced.y += sin(angle) * t * 22.0 * (0.5 + random(pindex));

  float breath = snoise(vec2(uTime * 0.45, pindex * 0.25)) * 0.16 + 1.56;
  float psize = breath * mix(0.88, 1.16, strength) * uSize;

  vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
  mvPosition.xyz += position * psize;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uPreserveColor;
uniform vec3 uNeutralColor;
uniform float uAdaptNeutral;
uniform float uLightMode;

varying vec2 vPUv;
varying vec2 vUv;

void main() {
  vec4 colA = texture2D(uTexture, vPUv);
  float grey = colA.r * 0.21 + colA.g * 0.71 + colA.b * 0.07;
  float peak = max(colA.r, max(colA.g, colA.b));
  float valley = min(colA.r, min(colA.g, colA.b));
  float chroma = peak - valley;

  float radius = 0.5;
  float border = 0.34;
  float dist = radius - distance(vUv, vec2(0.5));
  float softCircle = smoothstep(0.0, border, dist);

  // Shift neutral white typography toward theme ink while keeping colored emblem & red numerals intact
  float neutralWeight = (1.0 - smoothstep(0.05, 0.20, chroma)) * smoothstep(0.52, 0.85, peak);
  vec3 adaptedColor = mix(colA.rgb, uNeutralColor, neutralWeight * uAdaptNeutral);

  // Gently preserve definition on bright yellow/amber emblem highlights against light surfaces
  float highLumColor = smoothstep(0.68, 0.94, grey) * (1.0 - neutralWeight) * uLightMode;
  adaptedColor = mix(adaptedColor, adaptedColor * 0.86, highLumColor);

  vec3 monoRgb = vec3(grey) * uColor;
  vec3 rgb = mix(monoRgb, adaptedColor, uPreserveColor);
  float baseVis = mix(0.68 + 0.32 * peak, 1.0, colA.a);
  float visibility = mix(baseVis, max(baseVis, 0.86), uLightMode * smoothstep(0.06, 0.24, colA.a));
  float alpha = softCircle * colA.a * visibility;

  if (alpha < 0.02) discard;
  gl_FragColor = vec4(rgb, alpha);
}
`;

/**
 * High-resolution interpolated off-screen touch trail canvas for liquid particle scattering.
 */
class TouchTexture {
  size = 128;
  maxAge = 84;
  radius: number;
  trail: { x: number; y: number; age: number; force: number }[] = [];
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.Texture;

  constructor(radius: number) {
    this.radius = radius;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, this.size, this.size);
    this.texture = new THREE.Texture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
  }

  private easeOutSine(t: number) {
    return Math.sin((t * Math.PI) / 2);
  }

  addTouch(x: number, y: number) {
    const last = this.trail[this.trail.length - 1];
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      const dist = Math.hypot(dx, dy);
      const rawForce = Math.min(dist * dist * 7500 + 0.22, 1.0);
      // Sub-step fast pointer sweeps so waves flow smoothly without gaps
      const steps = Math.min(8, Math.max(1, Math.ceil(dist * 32)));
      for (let s = 1; s <= steps; s++) {
        const k = s / steps;
        this.trail.push({
          x: last.x + dx * k,
          y: last.y + dy * k,
          age: 0,
          force: rawForce,
        });
      }
    } else {
      this.trail.push({ x, y, age: 0, force: 0.45 });
    }
    if (this.trail.length > 180) {
      this.trail.splice(0, this.trail.length - 180);
    }
  }

  update() {
    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, this.size, this.size);

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age++;
      if (this.trail[i].age > this.maxAge) this.trail.splice(i, 1);
    }
    for (const point of this.trail) this.drawTouch(point);

    this.texture.needsUpdate = true;
  }

  private drawTouch(point: { x: number; y: number; age: number; force: number }) {
    const posX = point.x * this.size;
    const posY = (1 - point.y) * this.size;
    const riseEnd = this.maxAge * 0.22;
    let intensity: number;
    if (point.age < riseEnd) {
      intensity = this.easeOutSine(point.age / riseEnd);
    } else {
      intensity = 1 - this.easeOutSine((point.age - riseEnd) / (this.maxAge - riseEnd));
    }
    intensity *= point.force;
    if (intensity <= 0.01) return;

    const r = Math.max(2, this.size * this.radius * (0.45 + 0.55 * intensity));
    const grd = this.ctx.createRadialGradient(posX, posY, r * 0.15, posX, posY, r);
    grd.addColorStop(0, `rgba(255, 255, 255, ${(0.28 * intensity).toFixed(3)})`);
    grd.addColorStop(0.55, `rgba(255, 255, 255, ${(0.1 * intensity).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    this.ctx.beginPath();
    this.ctx.fillStyle = grd;
    this.ctx.arc(posX, posY, r, 0, Math.PI * 2);
    this.ctx.fill();
  }
}

export interface InteractiveParticlesProps {
  /** Initial image URL to sample particles from. */
  src?: string;
  /** Accessible alt text used if WebGL or motion is reduced. */
  alt?: string;
  /** Show an "Upload image" control so the user can supply their own image. */
  allowUpload?: boolean;
  uploadLabel?: string;
  onUpload?: (file: File) => void;
  /** Longest edge the source is downscaled to before sampling. */
  maxDimension?: number;
  className?: string;
  background?: string;
  color?: string;
  /** Preserve original artwork RGB colors instead of monochrome tinting. Defaults to true. */
  preserveColor?: boolean;
  /** Adapt neutral bright typography/highlights to `neutralColor` for theme contrast. */
  adaptNeutral?: boolean;
  /** Target ink color used for neutral white pixels when `adaptNeutral` is true. */
  neutralColor?: string;
  /** Hint that the parent background is light so bright emblem highlights stay crisp. */
  lightMode?: boolean;
  /** Force static accessible fallback (combined with OS prefers-reduced-motion). */
  reducedMotion?: boolean;
  size?: number;
  randomness?: number;
  depth?: number;
  touchRadius?: number;
  /** Minimum alpha or luminance threshold (0–255) for keeping a pixel. Defaults to 24. */
  threshold?: number;
}

export function InteractiveParticles({
  src,
  alt = 'Interactive Particles Showcase',
  allowUpload = true,
  uploadLabel = 'Upload image',
  onUpload,
  maxDimension = 380,
  className,
  background = '#090A0E',
  color = '#ffffff',
  preserveColor = true,
  adaptNeutral = false,
  neutralColor = '#ffffff',
  lightMode = false,
  reducedMotion: reducedMotionProp = false,
  size = 1.44,
  randomness = 0.08,
  depth = 0.35,
  touchRadius = 0.16,
  threshold = 8,
}: InteractiveParticlesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const uniformsRef = useRef<Record<string, THREE.IUniform> | null>(null);

  const [uploadedSrc, setUploadedSrc] = useState<string | null>(null);
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);
  const effectiveSrc = uploadedSrc ?? src ?? null;
  const useStaticFallback = Boolean(reducedMotionProp || osReducedMotion || webglUnsupported);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Dynamically update theme/color uniforms without recreating the WebGL context
  useEffect(() => {
    const u = uniformsRef.current;
    if (!u) return;
    if (u.uColor?.value instanceof THREE.Color) u.uColor.value.set(color);
    if (u.uNeutralColor?.value instanceof THREE.Color) u.uNeutralColor.value.set(neutralColor);
    if (u.uAdaptNeutral) u.uAdaptNeutral.value = adaptNeutral ? 1.0 : 0.0;
    if (u.uLightMode) u.uLightMode.value = lightMode ? 1.0 : 0.0;
  }, [color, neutralColor, adaptNeutral, lightMode]);

  // Build theme-adapted, tightly cropped static image for reduced-motion / non-WebGL fallback
  useEffect(() => {
    if (!useStaticFallback || !effectiveSrc) {
      setFallbackSrc(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return;

        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        const targetRgb = new THREE.Color(neutralColor);
        const tr = Math.round(targetRgb.r * 255);
        const tg = Math.round(targetRgb.g * 255);
        const tb = Math.round(targetRgb.b * 255);

        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (a <= threshold) continue;
          const px = (i >> 2) % w;
          const py = Math.floor((i >> 2) / w);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;

          if (adaptNeutral) {
            const r = d[i] / 255;
            const g = d[i + 1] / 255;
            const b = d[i + 2] / 255;
            const peak = Math.max(r, g, b);
            const chroma = peak - Math.min(r, g, b);
            const chromaFactor = 1 - Math.min(1, Math.max(0, (chroma - 0.05) / 0.15));
            const lumFactor = Math.min(1, Math.max(0, (peak - 0.52) / 0.33));
            const nw = chromaFactor * lumFactor;
            if (nw > 0.01) {
              d[i] = Math.round(d[i] + (tr - d[i]) * nw);
              d[i + 1] = Math.round(d[i + 1] + (tg - d[i + 1]) * nw);
              d[i + 2] = Math.round(d[i + 2] + (tb - d[i + 2]) * nw);
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);

        if (maxX >= minX && maxY >= minY) {
          const cw = maxX - minX + 1;
          const ch = maxY - minY + 1;
          const crop = document.createElement('canvas');
          crop.width = cw;
          crop.height = ch;
          const cctx = crop.getContext('2d');
          if (cctx) {
            cctx.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
            setFallbackSrc(crop.toDataURL('image/png'));
            return;
          }
        }
        setFallbackSrc(c.toDataURL('image/png'));
      } catch {
        setFallbackSrc(effectiveSrc);
      }
    };
    img.onerror = () => {
      if (!cancelled) setFallbackSrc(effectiveSrc);
    };
    img.src = effectiveSrc;
    return () => {
      cancelled = true;
    };
  }, [useStaticFallback, effectiveSrc, adaptNeutral, neutralColor, threshold]);

  const handleFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setUploadedSrc(url);
    onUpload?.(file);
  };

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const themePropsRef = useRef({ color, neutralColor, adaptNeutral, lightMode });
  themePropsRef.current = { color, neutralColor, adaptNeutral, lightMode };

  useEffect(() => {
    if (useStaticFallback) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !effectiveSrc) return;

    let disposed = false;
    const getSize = () => ({
      width: container.clientWidth || 1,
      height: container.clientHeight || 1,
    });
    let view = getSize();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, view.width / view.height, 1, 10000);
    camera.position.z = 300;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    if (!renderer.capabilities.isWebGL2 && !renderer.extensions.get('ANGLE_instanced_arrays')) {
      renderer.dispose();
      setWebglUnsupported(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnsupported(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(view.width, view.height);
    renderer.setClearColor(0x000000, 0);

    let fovHeight = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * camera.position.z;
    let fovWidth = fovHeight * camera.aspect;

    const clock = new THREE.Clock(true);
    const container3D = new THREE.Object3D();
    scene.add(container3D);

    const raycaster = new THREE.Raycaster();
    const mouseNDC = new THREE.Vector2();
    let rect = canvas.getBoundingClientRect();

    let object3D: THREE.Mesh | null = null;
    let hitArea: THREE.Mesh | null = null;
    let touch: TouchTexture | null = null;
    let uniforms: Record<string, THREE.IUniform> | null = null;
    let imgWidth = 0;
    let imgHeight = 0;
    let contentWidth = 0;
    let contentHeight = 0;
    let contentCenterX = 0;
    let contentCenterY = 0;

    // Smoothed pointer coordinates avoid sharp cursor teleports
    const pointerTarget = { x: 0.5, y: 0.5, active: false };
    const pointerSmooth = { x: 0.5, y: 0.5 };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      if (!rect.width || !rect.height) return;
      pointerTarget.x = (clientX - rect.left) / rect.width;
      pointerTarget.y = (clientY - rect.top) / rect.height;
      pointerTarget.active = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
      pointerSmooth.x = pointerTarget.x;
      pointerSmooth.y = pointerTarget.y;
    };

    const onPointerLeave = () => {
      pointerTarget.active = false;
    };

    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerdown', onPointerDown, { passive: true });
    canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const applyScale = () => {
      if (!object3D || !hitArea || !imgWidth || !imgHeight) return;
      const fitW = contentWidth > 0 ? contentWidth : imgWidth;
      const fitH = contentHeight > 0 ? contentHeight : imgHeight;
      const scaleX = (fovWidth * 0.90) / fitW;
      const scaleY = (fovHeight * 0.86) / fitH;
      const fitScale = Math.min(scaleX, scaleY);
      object3D.scale.set(fitScale, fitScale, 1);
      hitArea.scale.set(fitScale, fitScale, 1);
      container3D.position.set(
        (imgWidth * 0.5 - contentCenterX) * fitScale,
        (imgHeight * 0.5 - contentCenterY) * fitScale,
        0
      );
    };

    let loadedTexture: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      effectiveSrc,
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        loadedTexture = texture;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        const image = texture.image as HTMLImageElement;
        const adaptiveMax = view.width < 640 ? Math.min(maxDimension, 240) : maxDimension;
        const longest = Math.max(image.width, image.height);
        const scaleDown = longest > adaptiveMax ? adaptiveMax / longest : 1;
        imgWidth = Math.max(1, Math.round(image.width * scaleDown));
        imgHeight = Math.max(1, Math.round(image.height * scaleDown));
        const numPoints = imgWidth * imgHeight;

        const readCanvas = document.createElement('canvas');
        readCanvas.width = imgWidth;
        readCanvas.height = imgHeight;
        const rctx = readCanvas.getContext('2d')!;
        rctx.scale(1, -1);
        rctx.drawImage(image, 0, 0, imgWidth, imgHeight * -1);
        const pixelData = rctx.getImageData(0, 0, imgWidth, imgHeight).data;

        // Detect whether artwork uses alpha transparency (logos) or opaque brightness
        let hasTransparency = false;
        for (let i = 3; i < pixelData.length; i += 16) {
          if (pixelData[i] < 245) {
            hasTransparency = true;
            break;
          }
        }

        let numVisible = 0;
        let minX = imgWidth;
        let minY = imgHeight;
        let maxX = -1;
        let maxY = -1;
        for (let i = 0; i < numPoints; i++) {
          const idx = i * 4;
          const val = hasTransparency
            ? pixelData[idx + 3]
            : pixelData[idx] * 0.21 + pixelData[idx + 1] * 0.71 + pixelData[idx + 2] * 0.07;
          if (val > threshold) {
            numVisible++;
            const px = i % imgWidth;
            const py = Math.floor(i / imgWidth);
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }

        if (maxX >= minX && maxY >= minY) {
          contentWidth = maxX - minX + 1;
          contentHeight = maxY - minY + 1;
          contentCenterX = (minX + maxX) * 0.5;
          contentCenterY = (minY + maxY) * 0.5;
        } else {
          contentWidth = imgWidth;
          contentHeight = imgHeight;
          contentCenterX = imgWidth * 0.5;
          contentCenterY = imgHeight * 0.5;
        }

        const tp = themePropsRef.current;
        uniforms = {
          uTime: { value: 0 },
          uRandom: { value: randomness * 1.6 },
          uDepth: { value: 18.0 },
          uSize: { value: 0.4 },
          uTextureSize: { value: new THREE.Vector2(imgWidth, imgHeight) },
          uTexture: { value: texture },
          uTouch: { value: null },
          uColor: { value: new THREE.Color(tp.color) },
          uPreserveColor: { value: preserveColor ? 1.0 : 0.0 },
          uNeutralColor: { value: new THREE.Color(tp.neutralColor) },
          uAdaptNeutral: { value: tp.adaptNeutral ? 1.0 : 0.0 },
          uLightMode: { value: tp.lightMode ? 1.0 : 0.0 },
        };
        uniformsRef.current = uniforms;

      const material = new THREE.RawShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader: FRAG,
        depthTest: false,
        transparent: true,
      });

      const geometry = new THREE.InstancedBufferGeometry();

      const positions = new THREE.BufferAttribute(new Float32Array(4 * 3), 3);
      positions.setXYZ(0, -0.5, 0.5, 0.0);
      positions.setXYZ(1, 0.5, 0.5, 0.0);
      positions.setXYZ(2, -0.5, -0.5, 0.0);
      positions.setXYZ(3, 0.5, -0.5, 0.0);
      geometry.setAttribute('position', positions);

      const uvs = new THREE.BufferAttribute(new Float32Array(4 * 2), 2);
      uvs.setXY(0, 0.0, 0.0);
      uvs.setXY(1, 1.0, 0.0);
      uvs.setXY(2, 0.0, 1.0);
      uvs.setXY(3, 1.0, 1.0);
      geometry.setAttribute('uv', uvs);

      geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 2, 3, 1]), 1));

      const indices = new Uint16Array(numVisible);
      const offsets = new Float32Array(numVisible * 3);
      const angles = new Float32Array(numVisible);
      for (let i = 0, j = 0; i < numPoints; i++) {
        const idx = i * 4;
        const val = hasTransparency
          ? pixelData[idx + 3]
          : pixelData[idx] * 0.21 + pixelData[idx + 1] * 0.71 + pixelData[idx + 2] * 0.07;
        if (val <= threshold) continue;
        offsets[j * 3 + 0] = i % imgWidth;
        offsets[j * 3 + 1] = Math.floor(i / imgWidth);
        indices[j] = i;
        angles[j] = Math.random() * Math.PI * 2;
        j++;
      }
      geometry.setAttribute('pindex', new THREE.InstancedBufferAttribute(indices, 1, false));
      geometry.setAttribute('offset', new THREE.InstancedBufferAttribute(offsets, 3, false));
      geometry.setAttribute('angle', new THREE.InstancedBufferAttribute(angles, 1, false));

      object3D = new THREE.Mesh(geometry, material);
      container3D.add(object3D);

      const hitGeo = new THREE.PlaneGeometry(imgWidth, imgHeight, 1, 1);
      const hitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
      hitMat.visible = false;
      hitArea = new THREE.Mesh(hitGeo, hitMat);
      container3D.add(hitArea);

      touch = new TouchTexture(touchRadius);
      uniforms.uTouch.value = touch.texture;

      applyScale();

      gsap.to(uniforms.uSize, { value: size, duration: 0.9, ease: 'power3.out' });
      gsap.to(uniforms.uRandom, { value: randomness, duration: 1.0, ease: 'power3.out' });
      gsap.to(uniforms.uDepth, { value: depth, duration: 1.2, ease: 'power3.out' });
    }, undefined, () => {
      if (!disposed) setWebglUnsupported(true);
    });

    const applySize = () => {
      view = getSize();
      camera.aspect = view.width / view.height;
      camera.updateProjectionMatrix();
      fovHeight = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * camera.position.z;
      fovWidth = fovHeight * camera.aspect;
      renderer.setSize(view.width, view.height);
      rect = canvas.getBoundingClientRect();
      applyScale();
    };

    const onScroll = () => {
      if (canvasRef.current) rect = canvasRef.current.getBoundingClientRect();
    };
    const resizeObserver = new ResizeObserver(applySize);
    resizeObserver.observe(container);
    window.addEventListener('resize', applySize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    let isInViewport = true;
    const renderFrame = () => {
      const delta = Math.min(clock.getDelta(), 0.05);

      if (pointerTarget.active && hitArea && touch) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.35;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.35;
        mouseNDC.x = pointerSmooth.x * 2 - 1;
        mouseNDC.y = -(pointerSmooth.y * 2 - 1);
        raycaster.setFromCamera(mouseNDC, camera);
        const hits = raycaster.intersectObject(hitArea);
        if (hits.length > 0 && hits[0].uv) {
          touch.addTouch(hits[0].uv.x, hits[0].uv.y);
        }
      }

      if (touch) touch.update();
      if (uniforms) uniforms.uTime.value += delta;
      renderer.render(scene, camera);
    };

    const updateAnimationLoop = () => {
      renderer.setAnimationLoop(
        !disposed && isInViewport && !document.hidden ? renderFrame : null
      );
    };

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        isInViewport = entry.isIntersecting;
        updateAnimationLoop();
      },
      { rootMargin: '140px' }
    );
    const onVisibilityChange = () => updateAnimationLoop();
    visibilityObserver.observe(container);
    document.addEventListener('visibilitychange', onVisibilityChange);
    updateAnimationLoop();

    return () => {
      disposed = true;
      uniformsRef.current = null;
      renderer.setAnimationLoop(null);
      visibilityObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', applySize);
      window.removeEventListener('scroll', onScroll);
      resizeObserver.disconnect();
      if (uniforms) gsap.killTweensOf([uniforms.uSize, uniforms.uRandom, uniforms.uDepth]);
      if (loadedTexture) loadedTexture.dispose();
      if (object3D) {
        object3D.geometry.dispose();
        (object3D.material as THREE.Material).dispose();
      }
      if (hitArea) {
        hitArea.geometry.dispose();
        (hitArea.material as THREE.Material).dispose();
      }
      if (touch) touch.texture.dispose();
      renderer.dispose();
    };
  }, [
    useStaticFallback,
    effectiveSrc,
    preserveColor,
    size,
    randomness,
    depth,
    touchRadius,
    threshold,
    maxDimension,
  ]);

  if (useStaticFallback && effectiveSrc) {
    return (
      <div
        ref={containerRef}
        className={cn('relative flex h-full w-full items-center justify-center overflow-hidden p-2', className)}
        style={{ background }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={fallbackSrc ?? effectiveSrc}
          alt={alt}
          className={cn(
            'max-h-[86%] max-w-[90%] object-contain transition-opacity duration-150',
            fallbackSrc ? 'opacity-100' : 'opacity-0'
          )}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn('relative h-full w-full overflow-hidden touch-pan-y', className)}
      style={{ background }}
    >
      <canvas ref={canvasRef} aria-label={alt} className="block h-full w-full" />

      {allowUpload && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/60 backdrop-blur-sm transition-all duration-200 hover:border-white/20 hover:bg-white/10 hover:text-white/90"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {uploadLabel}
          </button>
        </>
      )}
    </div>
  );
}

export default InteractiveParticles;
