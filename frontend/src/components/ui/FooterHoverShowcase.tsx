'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { cn } from '../../lib/utils';

export type FooterGraphicShapeId =
  | 'ideate'
  | 'build'
  | 'pitch'
  | 'connect'
  | 'lead'
  | 'impact';

export interface FooterShowcaseItem {
  id: FooterGraphicShapeId | string;
  /** Short uppercase word shown in the giant kinetic display heading */
  label: string;
  /** Accessible aria-label describing the pillar */
  title: string;
  /** Rounded silhouette utility classes */
  shapeClass: string;
}

export interface FooterHoverShowcaseProps {
  items?: FooterShowcaseItem[];
  defaultTitle?: string;
  /** Enlarges the display wordmark edge-to-edge, crops slightly past the bottom edge, and adds a subtle bottom fade. */
  bleedBottom?: boolean;
  className?: string;
}

export const DEFAULT_FOOTER_SHOWCASE_ITEMS: FooterShowcaseItem[] = [
  {
    id: 'ideate',
    label: 'IDEATE',
    title: 'Ideate — Brainstorming and ideation workshops',
    shapeClass: 'rounded-full',
  },
  {
    id: 'build',
    label: 'BUILD',
    title: 'Build — MakerSpace and technical prototypes',
    shapeClass: 'rounded-[11px] sm:rounded-[18px]',
  },
  {
    id: 'pitch',
    label: 'PITCH',
    title: 'Pitch — Startup presentations and PitchBiz arena',
    shapeClass: 'rounded-t-full rounded-b-[10px] sm:rounded-b-[16px]',
  },
  {
    id: 'connect',
    label: 'CONNECT',
    title: 'Connect — Keynote speakers and ecosystem networking',
    shapeClass: 'rounded-full',
  },
  {
    id: 'lead',
    label: 'LEAD',
    title: 'Lead — Core Team coordination and student leadership',
    shapeClass: 'rounded-tl-[16px] rounded-tr-[6px] rounded-br-[16px] rounded-bl-[6px] sm:rounded-tl-[26px] sm:rounded-tr-[10px] sm:rounded-br-[26px] sm:rounded-bl-[10px]',
  },
  {
    id: 'impact',
    label: 'IMPACT',
    title: 'Impact — Flagship summits and auditorium impact',
    shapeClass: 'rounded-[14px] sm:rounded-[24px]',
  },
];

function PillarGraphic({ id, isActive }: { id: string; isActive: boolean }) {
  const stroke = 'currentColor';
  const sizeClass = cn(
    'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
    isActive
      ? 'h-5 w-5 scale-105 sm:h-7 sm:w-7'
      : 'h-3 w-3 min-[375px]:h-3.5 min-[375px]:w-3.5 sm:h-4 sm:w-4'
  );

  switch (id) {
    case 'ideate':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <circle cx="13" cy="14" r="6.5" stroke={stroke} strokeWidth="2.1" />
          <circle cx="20.5" cy="18.5" r="5" stroke={stroke} strokeWidth="2.1" opacity="0.72" />
          <circle cx="22.5" cy="8.5" r="2" fill={stroke} />
        </svg>
      );
    case 'build':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <rect x="6" y="6" width="8.5" height="8.5" rx="3" fill={stroke} />
          <rect x="17.5" y="6" width="8.5" height="8.5" rx="4.25" stroke={stroke} strokeWidth="2.1" />
          <rect x="6" y="17.5" width="8.5" height="8.5" rx="4.25" stroke={stroke} strokeWidth="2.1" opacity="0.75" />
          <rect x="17.5" y="17.5" width="8.5" height="8.5" rx="3" fill={stroke} opacity="0.85" />
        </svg>
      );
    case 'pitch':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <rect x="6.5" y="18" width="4.5" height="7" rx="2.25" fill={stroke} opacity="0.65" />
          <rect x="13.75" y="13" width="4.5" height="12" rx="2.25" fill={stroke} opacity="0.85" />
          <rect x="21" y="7" width="4.5" height="18" rx="2.25" fill={stroke} />
        </svg>
      );
    case 'connect':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <rect
            x="5.5"
            y="11"
            width="13"
            height="10"
            rx="5"
            stroke={stroke}
            strokeWidth="2.1"
          />
          <rect
            x="13.5"
            y="11"
            width="13"
            height="10"
            rx="5"
            stroke={stroke}
            strokeWidth="2.1"
            opacity="0.78"
          />
        </svg>
      );
    case 'lead':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <path
            d="M8.5 20.5L16 8.5L23.5 20.5"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="22.5" r="2.5" fill={stroke} />
        </svg>
      );
    case 'impact':
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" className={sizeClass} aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke={stroke} strokeWidth="1.9" opacity="0.55" />
          <circle cx="16" cy="16" r="6.2" stroke={stroke} strokeWidth="2.1" opacity="0.85" />
          <circle cx="16" cy="16" r="2.6" fill={stroke} />
        </svg>
      );
  }
}

/**
 * Skiper6-inspired interactive footer showcase featuring rounded geometric vector graphics,
 * spring cursor follower on desktop, tap + slide-scrub touch support on mobile,
 * and split-character kinetic wordmark transitions with zero redirects.
 */
export function FooterHoverShowcase({
  items = DEFAULT_FOOTER_SHOWCASE_ITEMS,
  defaultTitle = 'EDC ACROPOLIS',
  bleedBottom = false,
  className,
}: FooterHoverShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const showcaseRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const lastPointerTypeRef = useRef<string>('mouse');
  const isTouchScrubbingRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [badgeVisible, setBadgeVisible] = useState(false);
  const [wordHovered, setWordHovered] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState(false);

  const headingId = useId();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = prefersReducedMotion
    ? { stiffness: 2000, damping: 100, mass: 0.1 }
    : { stiffness: 380, damping: 30, mass: 0.45 };

  const cursorX = useSpring(rawX, springConfig);
  const cursorY = useSpring(rawY, springConfig);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsCompactMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Dismiss touch/keyboard selection when tapping outside the rounded strip or pressing Escape
  useEffect(() => {
    if (activeIndex === null) return;

    const handleDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      const insideStrip = Boolean(target && stripRef.current?.contains(target));
      if (!insideStrip) {
        setActiveIndex(null);
        setBadgeVisible(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
        setBadgeVisible(false);
      }
    };

    document.addEventListener('pointerdown', handleDocPointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleDocPointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex]);

  const handleContainerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.pointerType === 'touch' || isCompactMobile) return;
      const container = showcaseRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      rawX.set(e.clientX - rect.left + 8);
      rawY.set(e.clientY - rect.top + 8);
    },
    [isCompactMobile, rawX, rawY]
  );

  const handleStripPointerLeave = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setActiveIndex(null);
    setBadgeVisible(false);
  }, []);

  const handleTilePointerEnter = useCallback(
    (index: number, e: React.PointerEvent<HTMLButtonElement>) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.pointerType === 'touch' || isCompactMobile) return;
      setActiveIndex(index);
      setBadgeVisible(true);
    },
    [isCompactMobile]
  );

  // Mobile touch-scrub: sliding finger across the horizontal strip previews shapes in real time
  const handleStripTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    isTouchScrubbingRef.current = true;
    const hit = document.elementFromPoint(touch.clientX, touch.clientY);
    const btn = hit?.closest('[data-showcase-idx]') as HTMLElement | null;
    if (!btn) return;
    const idx = Number(btn.dataset.showcaseIdx);
    if (!Number.isNaN(idx)) {
      setActiveIndex(idx);
    }
  }, []);

  const handleTileClick = useCallback(
    (index: number) => {
      if (isTouchScrubbingRef.current) {
        isTouchScrubbingRef.current = false;
        return;
      }
      // Toggle cleanly on click/tap without any redirect
      setActiveIndex((prev) => (prev === index ? null : index));
    },
    []
  );

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null;
  const displayWord = (activeItem?.label || defaultTitle).toUpperCase();
  const characters = Array.from(displayWord);
  const wordKey = activeItem ? `item-${activeItem.id}` : 'idle-brand';
  const charLen = displayWord.length;
  const wordFontSize = bleedBottom
    ? charLen <= 5
      ? 'min(30cqi, 22.5rem)'
      : charLen <= 7
        ? 'min(25cqi, 20.5rem)'
        : 'min(17.2cqi, 17rem)'
    : charLen <= 5
      ? 'min(27cqi, 17.5rem)'
      : charLen <= 7
        ? 'min(22cqi, 16rem)'
        : 'min(15.2cqi, 13.5rem)';

  return (
    <section
      ref={showcaseRef}
      aria-labelledby={headingId}
      onPointerMove={handleContainerPointerMove}
      className={cn(
        'relative flex w-full flex-col items-center justify-center overflow-visible',
        bleedBottom ? 'py-0' : 'py-1 sm:py-2',
        className
      )}
    >
      {/* Floating Cursor-Tracking Graphic Orb (Desktop fine-pointer hover only) */}
      <AnimatePresence>
        {!isCompactMobile && badgeVisible && activeItem && (
          <motion.div
            key="cursor-graphic-orb"
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            style={{ x: cursorX, y: cursorY }}
            className="pointer-events-none absolute top-0 left-0 z-30 hidden h-[52px] w-[52px] items-center justify-center rounded-full bg-[#C01E30]/95 text-white shadow-[0_10px_24px_-6px_rgba(192,30,48,0.5)] ring-2 ring-white/25 dark:bg-[#E11D48]/95 sm:flex"
          >
            <PillarGraphic id={activeItem.id} isActive={false} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tightly Anchored Bottom-Aligned Hover / Touch-Scrub Strip */}
      <div
        ref={stripRef}
        role="group"
        aria-label="Interactive EDC pillars"
        onPointerLeave={handleStripPointerLeave}
        onTouchMove={handleStripTouchMove}
        onTouchEnd={() => {
          window.setTimeout(() => {
            isTouchScrubbingRef.current = false;
          }, 50);
        }}
        className="relative z-20 flex h-[48px] w-full flex-nowrap items-end justify-center gap-1 touch-pan-y min-[375px]:h-[52px] min-[375px]:gap-1.5 sm:h-[76px] sm:gap-2"
      >
        {items.map((item, idx) => {
          const isActive = activeIndex === idx;
          const isWordSynced = !isCompactMobile && wordHovered && activeIndex === null;
          return (
            <button
              key={item.id}
              type="button"
              data-showcase-idx={idx}
              aria-pressed={isActive}
              aria-label={item.title}
              onPointerEnter={(e) => handleTilePointerEnter(idx, e)}
              onPointerDown={(e) => {
                lastPointerTypeRef.current = e.pointerType;
              }}
              onFocus={() => {
                if (lastPointerTypeRef.current !== 'touch') {
                  setActiveIndex(idx);
                }
              }}
              onBlur={(e) => {
                if (stripRef.current && !stripRef.current.contains(e.relatedTarget as Node | null)) {
                  setActiveIndex(null);
                  setBadgeVisible(false);
                }
              }}
              onClick={() => handleTileClick(idx)}
              className="group relative flex shrink-0 touch-manipulation items-center justify-center border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C01E30] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F5F8] dark:focus-visible:ring-[#FB3748] dark:focus-visible:ring-offset-[#121316]"
            >
              <span
                style={{
                  transitionDelay: isWordSynced && !prefersReducedMotion ? `${idx * 26}ms` : '0ms',
                }}
                className={cn(
                  'relative flex items-center justify-center overflow-hidden border transition-[width,height,transform,background-color,border-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer',
                  item.shapeClass,
                  isActive
                    ? 'h-[44px] w-[44px] min-[375px]:h-[48px] min-[375px]:w-[48px] border-[#C01E30] bg-[#C01E30] text-white shadow-[0_10px_22px_-6px_rgba(192,30,48,0.55)] sm:h-[72px] sm:w-[72px] dark:border-[#FB7185]/70 dark:bg-[#E11D48]'
                    : isWordSynced
                      ? 'h-[26px] w-[26px] min-[375px]:h-[30px] min-[375px]:w-[30px] -translate-y-1.5 scale-110 border-[#C01E30]/55 bg-[#F4E6E8] text-[#C01E30] shadow-[0_6px_14px_-4px_rgba(192,30,48,0.28)] sm:h-[36px] sm:w-[36px] dark:border-[#FB7185]/60 dark:bg-[#2A191F] dark:text-[#FB7185]'
                      : 'h-[26px] w-[26px] min-[375px]:h-[30px] min-[375px]:w-[30px] border-black/10 bg-[#E9EAEF] text-[#171920] hover:border-[#C01E30]/40 sm:h-[36px] sm:w-[36px] dark:border-white/15 dark:bg-[#1E2027] dark:text-[#ECEEF2]'
                )}
              >
                <PillarGraphic id={item.id} isActive={isActive} />
              </span>
            </button>
          );
        })}
      </div>

      {/* Monumental Edge-to-Edge Big Shoulders Display Wordmark */}
      <div
        className={cn(
          'relative z-10 w-full overflow-hidden text-center',
          bleedBottom ? 'mt-2 sm:mt-2.5' : 'mt-2 sm:mt-2.5'
        )}
        style={{ containerType: 'inline-size' }}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch' && !isCompactMobile) {
            setWordHovered(true);
          }
        }}
        onPointerLeave={() => setWordHovered(false)}
      >
        <div
          style={{ fontSize: wordFontSize }}
          className={cn(
            'relative w-full overflow-hidden',
            bleedBottom ? 'h-[0.62em] sm:h-[0.64em]' : 'h-auto'
          )}
        >
          <h2
            id={headingId}
            aria-live="polite"
            style={{
              fontFamily: 'var(--font-big-shoulders), var(--font-bricolage), sans-serif',
              fontWeight: 900,
            }}
            className={cn(
              'm-0 flex w-full items-start justify-center text-[1em] font-black uppercase tracking-[-0.02em] select-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none',
              bleedBottom ? 'pt-[0.03em] leading-[0.84]' : 'pt-[0.04em] leading-[0.88]',
              wordHovered && !activeItem && !prefersReducedMotion && '-translate-y-[2px]'
            )}
          >
            <span className="sr-only">{activeItem ? activeItem.label : defaultTitle}</span>

            <AnimatePresence
              mode={isCompactMobile || prefersReducedMotion ? 'wait' : 'popLayout'}
              initial={false}
            >
              <motion.span
                key={wordKey}
                aria-hidden="true"
                initial={
                  isCompactMobile || prefersReducedMotion ? { opacity: 0.4, y: 6 } : undefined
                }
                animate={
                  isCompactMobile || prefersReducedMotion ? { opacity: 1, y: 0 } : undefined
                }
                exit={
                  isCompactMobile || prefersReducedMotion ? { opacity: 0.2, y: -6 } : undefined
                }
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'inline-flex flex-nowrap items-center justify-center whitespace-nowrap transition-colors duration-200',
                  activeItem || wordHovered
                    ? 'text-[#C01E30] dark:text-[#F43F5E]'
                    : 'text-[#111318] dark:text-[#F8F8FA]'
                )}
              >
                {isCompactMobile || prefersReducedMotion
                  ? displayWord
                  : characters.map((char, i) => (
                      <span key={`${wordKey}-${i}`} className="inline-block overflow-hidden">
                        <motion.span
                          className="inline-block will-change-transform"
                          initial={{ y: '55%', opacity: 0 }}
                          animate={{ y: '0%', opacity: 1 }}
                          exit={{ y: '-55%', opacity: 0 }}
                          transition={{
                            duration: 0.24,
                            delay: i * 0.016,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          {char === ' ' ? '\u00A0' : char}
                        </motion.span>
                      </span>
                    ))}
              </motion.span>
            </AnimatePresence>
          </h2>
          {bleedBottom && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[34%] bg-gradient-to-t from-[#F3F3F5]/85 via-[#F3F3F5]/22 to-transparent dark:from-[#15161A]/85 dark:via-[#15161A]/22"
            />
          )}
        </div>
      </div>
    </section>
  );
}

export default FooterHoverShowcase;
