'use client';

import React, { memo, useEffect, useRef, type CSSProperties } from 'react';
import { Mail } from 'lucide-react';
import {
  EDC_CONTOUR_PATHS,
  EDC_CRIMSON,
  EDC_MONOGRAM_FOIL_DATA_URL,
} from './EdcMark';

type Palette = 'dark' | 'light';

export interface ProfileCardProps {
  avatarUrl?: string;
  iconUrl?: string;
  miniAvatarUrl?: string;
  name?: string;
  title?: string;
  handle?: string;
  status?: string;
  statusColor?: string;
  contactText?: string;
  showUserInfo?: boolean;
  onContactClick?: () => void;
  theme?: Palette;
  backdropColor?: string;
  radius?: number;
  holo?: number;
  glare?: number;
  enableTilt?: boolean;
  tiltStrength?: number;
  parallax?: number;
  enableMobileTilt?: boolean;
  mobileTiltSensitivity?: number;
  intro?: boolean;
  className?: string;
}

interface Engine {
  aim: (nx: number, ny: number, on?: boolean) => void;
  release: () => void;
  write: () => void;
}

type OrientationPermission = {
  requestPermission?: () => Promise<PermissionState>;
};

const THEMES: Record<Palette, Record<string, string>> = {
  dark: {
    '--pc-frame': 'rgba(23, 23, 25, 0.72)',
    '--pc-frame-edge': 'rgba(255, 255, 255, 0.08)',
    '--pc-frame-highlight': 'rgba(255, 255, 255, 0.07)',
    '--pc-frame-shadow':
      '0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)',
    '--pc-tile': 'linear-gradient(180deg, #24222a 0%, #141318 100%)',
    '--pc-tile-edge': 'rgba(255, 255, 255, 0.07)',
    '--pc-tile-highlight': 'rgba(255, 255, 255, 0.12)',
    '--pc-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.7)',
    '--pc-ink': '#f4f4f5',
    '--pc-muted': 'rgba(244, 244, 245, 0.65)',
    '--pc-hover': 'brightness(1.12)',
    '--pc-press': 'brightness(0.8)',
    '--pc-shade': 'rgba(0, 0, 0, 0.4)',
  },
  light: {
    '--pc-frame': 'rgba(244, 244, 246, 0.85)',
    '--pc-frame-edge': 'rgba(24, 24, 27, 0.08)',
    '--pc-frame-highlight': 'rgba(255, 255, 255, 0.95)',
    '--pc-frame-shadow':
      '0 22px 44px -22px rgba(24, 24, 27, 0.28), 0 6px 16px -10px rgba(24, 24, 27, 0.16)',
    '--pc-tile': 'linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)',
    '--pc-tile-edge': 'rgba(24, 24, 27, 0.08)',
    '--pc-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--pc-tile-shadow': '0 4px 10px -5px rgba(24, 24, 27, 0.22)',
    '--pc-ink': '#27272a',
    '--pc-muted': 'rgba(39, 39, 42, 0.65)',
    '--pc-hover': 'brightness(0.97)',
    '--pc-press': 'brightness(0.92)',
    '--pc-shade': 'rgba(24, 24, 27, 0.14)',
  },
};

const FOILS: Record<Palette, Record<string, string>> = {
  dark: {
    '--pc-blend': 'color-dodge',
    '--pc-holo-filter': 'hue-rotate(0deg)',
    '--pc-sheen': 'rgba(255, 255, 255, 0.18)',
  },
  light: {
    '--pc-blend': 'multiply',
    '--pc-holo-filter': 'invert(1) hue-rotate(180deg)',
    '--pc-sheen': 'rgba(255, 255, 255, 0)',
  },
};

/** Official EDC monogram repeating pattern for holographic foil mask */
export const EDC_FOIL_PATTERN_DATA_URL = EDC_MONOGRAM_FOIL_DATA_URL;

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='500' height='500'><filter id='g' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0.55 0 0 0 -0.24 0.55 0 0 0 -0.24 0.55 0 0 0 -0.24 0 0 0 0 1'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>"
)}")`;

const SPECTRUM =
  'repeating-linear-gradient(0deg, hsl(2, 100%, 73%) 5%, hsl(53, 100%, 69%) 10%, hsl(93, 100%, 69%) 15%, hsl(176, 100%, 76%) 20%, hsl(228, 100%, 74%) 25%, hsl(260, 100%, 76%) 30%, hsl(2, 100%, 73%) 35%)';
const BARS =
  'repeating-linear-gradient(-45deg, #0e152e 0%, hsl(180, 10%, 60%) 3.8%, hsl(180, 29%, 66%) 4.5%, hsl(180, 10%, 60%) 5.2%, #0e152e 10%, #0e152e 12%)';
const FALLOFF =
  'radial-gradient(farthest-corner circle at var(--pc-pointer-x) var(--pc-pointer-y), hsla(0, 0%, 0%, 0.1) 12%, hsla(0, 0%, 0%, 0.15) 20%, hsla(0, 0%, 0%, 0.25) 120%)';
const PATTERN_POSITION =
  'calc(50% - var(--pc-shift-x) * 1.5) calc(65% - var(--pc-shift-y) * 1.5)';

const ROOT_VARS = {
  '--pc-light-x': '50%',
  '--pc-light-y': '50%',
  '--pc-pointer-x': '50%',
  '--pc-pointer-y': '50%',
  '--pc-band-x': '50%',
  '--pc-band-y': '50%',
  '--pc-reach': 0,
  '--pc-rotate-x': '0deg',
  '--pc-rotate-y': '0deg',
  '--pc-shift-x': '0px',
  '--pc-shift-y': '0px',
  '--pc-tilt': 0,
  '--pc-active': 0,
};

const SHEEN_STYLE: CSSProperties = {
  background:
    'radial-gradient(farthest-corner circle at calc(var(--pc-light-x) - 10px) calc(var(--pc-light-y) - 10px), var(--pc-sheen) 0%, transparent 55%)',
  opacity: 'calc(var(--pc-holo) * var(--pc-active))',
};

const HOLO_STYLE: CSSProperties = {
  backgroundImage: `${SPECTRUM}, ${BARS}, ${FALLOFF}`,
  backgroundPosition:
    '0 var(--pc-band-y), var(--pc-band-x) var(--pc-band-y), center',
  backgroundSize: '500% 500%, 300% 300%, 200% 200%',
  backgroundBlendMode: 'color, hard-light',
  filter:
    'brightness(calc(0.66 + 0.19 * var(--pc-active))) contrast(calc(1.33 + 0.17 * var(--pc-active))) saturate(calc(0.33 + 0.17 * var(--pc-active))) var(--pc-holo-filter)',
  opacity:
    'calc(var(--pc-holo) * var(--pc-holo-gain) * (0.5 + 0.5 * var(--pc-active)))',
  WebkitMaskImage: 'var(--pc-pattern)',
  WebkitMaskSize: 'var(--pc-pattern-size)',
  WebkitMaskPosition: PATTERN_POSITION,
  WebkitMaskRepeat: 'repeat',
  maskImage: 'var(--pc-pattern)',
  maskSize: 'var(--pc-pattern-size)',
  maskPosition: PATTERN_POSITION,
  maskRepeat: 'repeat',
};

const GLOW_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, hsl(176, 100%, 76%), hsl(228, 100%, 74%), hsl(260, 100%, 76%), hsl(2, 100%, 73%), hsl(53, 100%, 69%), hsl(93, 100%, 69%)), radial-gradient(circle at var(--pc-pointer-x) var(--pc-pointer-y), hsl(0, 0%, 70%) 0%, hsla(0, 0%, 30%, 0.2) 90%), var(--pc-grain)',
  backgroundSize: '250% 250%, 100% 100%, 220px 220px',
  backgroundPosition: 'var(--pc-pointer-x) var(--pc-pointer-y), center, 0 0',
  backgroundBlendMode: 'color-dodge',
  filter:
    'brightness(calc(2 - var(--pc-reach))) contrast(calc(var(--pc-reach) + 2)) saturate(calc(0.5 + var(--pc-reach)))',
  mixBlendMode: 'luminosity',
  opacity: 'calc(var(--pc-active) * var(--pc-holo-detail))',
};

const SHIFT_STYLE: CSSProperties = {
  backgroundImage: `${SPECTRUM}, ${BARS}, ${FALLOFF}`,
  backgroundPosition:
    '0 var(--pc-band-y), calc(var(--pc-band-x) * 0.4) calc(var(--pc-band-y) * 0.5), center',
  backgroundSize: '200% 300%, 700% 700%, 100% 100%',
  backgroundBlendMode: 'color, hard-light',
  mixBlendMode: 'difference',
  filter: 'brightness(0.8) contrast(1.5)',
  opacity: 'calc(var(--pc-active) * var(--pc-holo-detail))',
};

const PHOTO_STYLE: CSSProperties = {
  inset: 'calc(var(--pc-parallax) * -1)',
  width: 'calc(100% + var(--pc-parallax) * 2)',
  height: 'calc(100% + var(--pc-parallax) * 2)',
  transform: 'translate3d(var(--pc-shift-x), var(--pc-shift-y), 0)',
};

const SCRIM_STYLE: CSSProperties = {
  background:
    'linear-gradient(to top, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.65) 12%, rgba(0, 0, 0, 0.48) 24%, rgba(0, 0, 0, 0.25) 36%, rgba(0, 0, 0, 0.08) 48%, rgba(0, 0, 0, 0) 58%)',
};

const GLARE_STYLE: CSSProperties = {
  background:
    'radial-gradient(farthest-corner circle at var(--pc-light-x) var(--pc-light-y), rgba(255, 255, 255, 0.8) 0%, rgba(255, 255, 255, 0.36) 20%, rgba(255, 255, 255, 0) 60%)',
  opacity: 'calc(var(--pc-glare) * var(--pc-active))',
};

const SHADE_STYLE: CSSProperties = {
  background:
    'radial-gradient(farthest-corner circle at var(--pc-light-x) var(--pc-light-y), transparent 30%, var(--pc-shade) 100%)',
  opacity: 'calc(var(--pc-glare) * var(--pc-tilt))',
};

const ROOT =
  'relative w-[340px] max-w-full touch-pan-y [perspective:1000px] [-webkit-tap-highlight-color:transparent]';
const BODY =
  'relative flex flex-col gap-[10px] rounded-[calc(var(--pc-radius)+10px)] p-[10px] backdrop-blur-[20px] backdrop-saturate-[1.6] will-change-transform [background:var(--pc-frame)] [box-shadow:var(--pc-frame-shadow)] [transform:rotateX(var(--pc-rotate-x))_rotateY(var(--pc-rotate-y))]';
const TILE =
  'relative isolate aspect-[4/5] overflow-hidden rounded-[var(--pc-radius)] [background:var(--pc-backdrop)] [box-shadow:var(--pc-tile-shadow)]';
const LAYER = 'pointer-events-none absolute inset-0 rounded-[inherit]';
const HOLO = `${LAYER} [mix-blend-mode:var(--pc-blend)]`;
const HOLO_LAYER = 'absolute inset-0';
const PHOTO =
  'pointer-events-none absolute select-none object-cover object-center';
const INFO = 'absolute bottom-[18px] left-5 right-5 text-white';
const NAME =
  'm-0 text-[20px] font-semibold leading-[1.25] tracking-[-0.01em] text-[inherit] truncate';
const TITLE = 'mx-0 mb-0 mt-1 text-[13.5px] leading-[1.4] text-white/80 line-clamp-2';
const TILE_RIM = `${LAYER} [box-shadow:inset_0_0_0_1px_var(--pc-tile-edge),inset_0_1px_0_var(--pc-tile-highlight)]`;
const FOOTER = 'flex min-w-0 items-center gap-3 px-5 pb-2 pt-1.5';
const AVATAR =
  "relative h-9 w-9 flex-none overflow-hidden rounded-full [background:var(--pc-tile)] after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] after:[box-shadow:inset_0_0_0_1px_var(--pc-tile-edge)]";
const AVATAR_IMAGE = 'block h-full w-full object-cover object-top';
const META = 'flex min-w-0 flex-1 flex-col gap-[2px]';
const HANDLE =
  'overflow-hidden text-ellipsis whitespace-nowrap text-[13.5px] font-semibold leading-[1.25] text-[var(--pc-ink)]';
const STATUS =
  "flex items-center gap-1.5 whitespace-nowrap text-[12px] leading-[1.25] text-[var(--pc-muted)] before:h-1.5 before:w-1.5 before:flex-none before:rounded-full before:bg-[var(--pc-status)] before:content-['']";
const CONTACT =
  'flex h-9 flex-none cursor-pointer items-center gap-1.5 rounded-[calc(var(--pc-radius)*0.75)] border-none px-3.5 font-[inherit] text-[13px] font-semibold text-[var(--pc-ink)] [background:var(--pc-tile)] [box-shadow:inset_0_0_0_1px_var(--pc-tile-edge),inset_0_1px_0_var(--pc-tile-highlight),var(--pc-tile-shadow)] transition-[filter,transform] duration-200 hover:[filter:var(--pc-hover)] active:scale-[0.96] active:duration-0 active:[filter:var(--pc-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-ink)]';
const GLARE = `${LAYER} mix-blend-overlay`;
const RIM = `${LAYER} [box-shadow:inset_0_0_0_1px_var(--pc-frame-edge),inset_0_1px_0_var(--pc-frame-highlight)]`;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const isDark = (color: string): boolean | null => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
  if (!match) return null;
  const hex =
    match[1].length === 3
      ? match[1].replace(/./g, (digit) => digit + digit)
      : match[1];
  const [r, g, b] = [0, 2, 4].map(
    (index) => parseInt(hex.slice(index, index + 2), 16) / 255
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5;
};

/**
 * Creates high-contrast editorial fallback portrait artwork with official EDC crest
 * when no user photo is provided.
 */
export function createEditorialCrestDataUrl(params: {
  name: string;
  batch?: string;
  company?: string;
  roleBadge?: string;
}): string {
  const initials = params.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const safeBatch = (params.batch ? `BATCH ${params.batch}` : 'EDC ACROPOLIS').replace(
    /[<>&'"]/g,
    ''
  );
  const safeBadge = (params.roleBadge || 'VERIFIED FELLOW')
    .toUpperCase()
    .slice(0, 22)
    .replace(/[<>&'"]/g, '');
  const safeCompany = (params.company || 'ACROPOLIS INDORE')
    .toUpperCase()
    .slice(0, 26)
    .replace(/[<>&'"]/g, '');

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='800' viewBox='0 0 640 800'>
    <defs>
      <linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'>
        <stop offset='0%' stop-color='#1b1b1e'/>
        <stop offset='55%' stop-color='#101011'/>
        <stop offset='100%' stop-color='#1c1214'/>
      </linearGradient>
      <radialGradient id='glow' cx='50%' cy='36%' r='52%'>
        <stop offset='0%' stop-color='${EDC_CRIMSON}' stop-opacity='0.28'/>
        <stop offset='100%' stop-color='${EDC_CRIMSON}' stop-opacity='0'/>
      </radialGradient>
    </defs>
    <rect width='640' height='800' fill='url(#bg)'/>
    <rect width='640' height='800' fill='url(#glow)'/>
    <g stroke='#F1F0ED' stroke-opacity='0.09' fill='none'>
      <rect x='34' y='34' width='572' height='732' rx='18'/>
      <line x1='34' y1='112' x2='606' y2='112'/>
      <circle cx='320' cy='344' r='164'/>
      <circle cx='320' cy='344' r='132' stroke-dasharray='4 8'/>
      <line x1='116' y1='344' x2='156' y2='344'/>
      <line x1='484' y1='344' x2='524' y2='344'/>
    </g>
    <text x='64' y='82' font-family='monospace' font-size='18' font-weight='600' letter-spacing='3' fill='${EDC_CRIMSON}'>${safeBatch}</text>
    <text x='576' y='82' text-anchor='end' font-family='monospace' font-size='16' font-weight='500' letter-spacing='2' fill='#F1F0ED' fill-opacity='0.68'>${safeBadge}</text>
    <g transform='translate(284 146) scale(0.068)' fill='${EDC_CRIMSON}' fill-opacity='0.9'>
      <path d='${EDC_CONTOUR_PATHS.main}'/>
      <path d='${EDC_CONTOUR_PATHS.eUpper}'/>
    </g>
    <circle cx='320' cy='366' r='108' fill='#171719' stroke='${EDC_CRIMSON}' stroke-width='2.5'/>
    <text x='320' y='398' text-anchor='middle' font-family='sans-serif' font-size='96' font-weight='700' letter-spacing='-2' fill='#F1F0ED'>${initials}</text>
    <text x='320' y='560' text-anchor='middle' font-family='monospace' font-size='15' font-weight='600' letter-spacing='4' fill='#F1F0ED' fill-opacity='0.54'>${safeCompany}</text>
  </svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  avatarUrl = '',
  iconUrl,
  miniAvatarUrl,
  name = 'Javi A. Torres',
  title = 'Software Engineer',
  handle = 'javicodes',
  status = 'Online',
  statusColor = '#22c55e',
  contactText = 'Contact',
  showUserInfo = true,
  onContactClick,
  theme = 'dark',
  backdropColor,
  radius = 16,
  holo = 0.8,
  glare = 0.5,
  enableTilt = true,
  tiltStrength = 12,
  parallax = 8,
  enableMobileTilt = false,
  mobileTiltSensitivity = 5,
  intro = true,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const settings = {
    enableTilt,
    tiltStrength,
    parallax,
    mobileTiltSensitivity,
    intro,
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const size = { width: root.offsetWidth, height: root.offsetHeight };
    const x = { p: 0, v: 0, target: 0 };
    const y = { p: 0, v: 0, target: 0 };
    const light = { p: 0, target: 0 };
    let raf = 0;
    let last = 0;
    let slowUntil = 0;
    let touchId: number | null = null;

    const write = () => {
      const {
        enableTilt: tiltOn,
        tiltStrength: strength,
        parallax: depth,
      } = settingsRef.current;
      const angle = tiltOn && !reduced ? strength : 0;
      const tilt = Math.min(1, Math.hypot(x.p, y.p));
      const style = root.style;
      style.setProperty(
        '--pc-light-x',
        `${((x.p + 1) * 0.5 * size.width).toFixed(1)}px`
      );
      style.setProperty(
        '--pc-light-y',
        `${((y.p + 1) * 0.5 * size.height).toFixed(1)}px`
      );
      style.setProperty(
        '--pc-pointer-x',
        `${((x.p + 1) * 50).toFixed(2)}%`
      );
      style.setProperty(
        '--pc-pointer-y',
        `${((y.p + 1) * 50).toFixed(2)}%`
      );
      style.setProperty('--pc-band-x', `${(50 + x.p * 15).toFixed(2)}%`);
      style.setProperty('--pc-band-y', `${(50 + y.p * 15).toFixed(2)}%`);
      style.setProperty('--pc-rotate-x', `${(y.p * angle).toFixed(3)}deg`);
      style.setProperty('--pc-rotate-y', `${(-x.p * angle).toFixed(3)}deg`);
      style.setProperty(
        '--pc-shift-x',
        `${(x.p * (reduced ? 0 : depth)).toFixed(2)}px`
      );
      style.setProperty(
        '--pc-shift-y',
        `${(y.p * (reduced ? 0 : depth)).toFixed(2)}px`
      );
      style.setProperty('--pc-reach', tilt.toFixed(4));
      style.setProperty('--pc-tilt', (tilt * light.p).toFixed(4));
      style.setProperty('--pc-active', light.p.toFixed(4));
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const slow = now < slowUntil;
      const stiffness = slow ? 24 : 120;
      const damping = slow ? 9 : 16;
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of [x, y]) {
          axis.v +=
            (stiffness * (axis.target - axis.p) - damping * axis.v) * h;
          axis.p += axis.v * h;
        }
      }
      const tau = light.target > light.p ? 0.18 : slow ? 0.9 : 0.45;
      light.p += (light.target - light.p) * (1 - Math.exp(-dt / tau));
      write();
      const moving =
        Math.abs(x.target - x.p) > 0.0005 ||
        Math.abs(y.target - y.p) > 0.0005 ||
        Math.abs(x.v) > 0.0005 ||
        Math.abs(y.v) > 0.0005 ||
        Math.abs(light.target - light.p) > 0.002;
      if (moving) {
        raf = requestAnimationFrame(frame);
      } else {
        x.p = x.target;
        y.p = y.target;
        light.p = light.target;
        write();
        raf = 0;
      }
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const aim = (nx: number, ny: number, on = true) => {
      x.target = clamp(nx, -1, 1);
      y.target = clamp(ny, -1, 1);
      light.target = on ? 1 : 0;
      slowUntil = 0;
      wake();
    };

    const aimAt = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      aim(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        ((event.clientY - rect.top) / rect.height) * 2 - 1
      );
    };

    const release = () => aim(0, 0, false);

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') aimAt(event);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || event.pointerId === touchId)
        aimAt(event);
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') release();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      touchId = event.pointerId;
      aimAt(event);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== touchId) return;
      touchId = null;
      release();
    };

    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);

    const observer = new ResizeObserver(() => {
      size.width = root.offsetWidth;
      size.height = root.offsetHeight;
      write();
    });
    observer.observe(root);

    engineRef.current = { aim, release, write };

    if (settingsRef.current.intro && !reduced) {
      x.p = 0.62;
      y.p = -0.55;
      light.p = 1;
      slowUntil = performance.now() + 1400;
      write();
      wake();
    } else {
      write();
    }

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.write();
  }, [enableTilt, tiltStrength, parallax]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enableMobileTilt) return;

    let listening = false;
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta == null || event.gamma == null) return;
      const sensitivity = settingsRef.current.mobileTiltSensitivity;
      engineRef.current?.aim(
        (event.gamma * sensitivity) / 150,
        ((event.beta - 20) * sensitivity) / 150
      );
    };
    const listen = () => {
      if (listening) return;
      listening = true;
      window.addEventListener('deviceorientation', onOrientation);
    };
    const onClick = () => {
      const Motion = window.DeviceOrientationEvent as unknown as
        | OrientationPermission
        | undefined;
      if (Motion && typeof Motion.requestPermission === 'function') {
        Motion.requestPermission()
          .then((state) => {
            if (state === 'granted') listen();
          })
          .catch(() => {});
      } else {
        listen();
      }
    };

    root.addEventListener('click', onClick);
    return () => {
      root.removeEventListener('click', onClick);
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }, [enableMobileTilt]);

  const palette: Palette = theme === 'light' ? 'light' : 'dark';
  const foil: Palette = backdropColor
    ? (isDark(backdropColor) ?? palette === 'dark')
      ? 'dark'
      : 'light'
    : palette;
  const backdrop = backdropColor
    ? `linear-gradient(180deg, color-mix(in srgb, ${backdropColor}, #ffffff 12%) 0%, color-mix(in srgb, ${backdropColor}, #000000 18%) 100%)`
    : 'var(--pc-tile)';

  // The official EDC monogram pattern is used by default for the holographic foil mask
  const patternUrl = iconUrl || EDC_MONOGRAM_FOIL_DATA_URL;

  // Render fallback crest image if avatarUrl is missing
  const effectiveAvatar =
    avatarUrl ||
    createEditorialCrestDataUrl({
      name: name || 'EDC Member',
      roleBadge: status,
      company: title,
    });

  return (
    <div
      ref={rootRef}
      className={`profile-card ${ROOT} ${className}`.trim()}
      style={
        {
          ...ROOT_VARS,
          ...THEMES[palette],
          ...FOILS[foil],
          '--pc-radius': `${Math.max(0, radius)}px`,
          '--pc-backdrop': backdrop,
          '--pc-holo': clamp(holo, 0, 1),
          '--pc-glare': clamp(glare, 0, 1),
          '--pc-parallax': `${Math.max(0, parallax)}px`,
          '--pc-status': statusColor,
          '--pc-grain': GRAIN,
          '--pc-pattern': `url("${patternUrl}")`,
          '--pc-pattern-size': '180% auto',
          '--pc-holo-gain': 1.25,
          '--pc-holo-detail': foil === 'dark' ? 1 : 0.45,
        } as CSSProperties
      }
    >
      <div className={BODY}>
        <div className={TILE}>
          <span className={LAYER} style={SHEEN_STYLE} />
          <span className={HOLO} style={HOLO_STYLE}>
            <span className={HOLO_LAYER} style={GLOW_STYLE} />
            <span className={HOLO_LAYER} style={SHIFT_STYLE} />
          </span>

          <img
            className={PHOTO}
            style={PHOTO_STYLE}
            src={effectiveAvatar}
            alt={name || ''}
            loading="lazy"
            draggable={false}
          />

          {(name || title) && (
            <>
              <span className={LAYER} style={SCRIM_STYLE} />
              <div className={INFO}>
                {name && <h3 className={NAME}>{name}</h3>}
                {title && <p className={TITLE}>{title}</p>}
              </div>
            </>
          )}
          <span className={TILE_RIM} />
        </div>

        {showUserInfo && (
          <div className={FOOTER}>
            {miniAvatarUrl ? (
              <span className={AVATAR}>
                <img
                  className={AVATAR_IMAGE}
                  src={miniAvatarUrl}
                  alt=""
                  loading="lazy"
                  draggable={false}
                />
              </span>
            ) : (
              <span className={AVATAR}>
                <img
                  className={AVATAR_IMAGE}
                  src={effectiveAvatar}
                  alt=""
                  loading="lazy"
                  draggable={false}
                />
              </span>
            )}
            <div className={META}>
              {handle && <span className={HANDLE}>@{handle}</span>}
              {status && <span className={STATUS}>{status}</span>}
            </div>
            {contactText && (
              <button
                type="button"
                className={CONTACT}
                onClick={(e) => {
                  e.stopPropagation();
                  onContactClick?.();
                }}
                aria-label={name ? `${contactText} ${name}` : contactText}
              >
                {contactText.toLowerCase().includes('linkedin') ? (
                  <svg className="h-3.5 w-3.5 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                  </svg>
                ) : (
                  <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                )}
                <span>{contactText}</span>
              </button>
            )}
          </div>
        )}

        <span className={GLARE} style={GLARE_STYLE} />
        <span className={LAYER} style={SHADE_STYLE} />
        <span className={RIM} />
      </div>
    </div>
  );
};

export default memo(ProfileCard);
