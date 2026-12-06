'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface FooterShowcaseItem {
  id: string;
  /** Short uppercase word shown in the giant kinetic display heading */
  label: string;
  /** Full accessible title & micro-caption displayed beneath the wordmark */
  title: string;
  /** Preview image URL */
  image: string;
  /** Target navigation URL when clicked/activated */
  href: string;
}

export interface FooterHoverShowcaseProps {
  items?: FooterShowcaseItem[];
  defaultTitle?: string;
  defaultSubtitle?: string;
  className?: string;
}

export const DEFAULT_FOOTER_SHOWCASE_ITEMS: FooterShowcaseItem[] = [
  {
    id: 'summit',
    label: 'SUMMIT',
    title: 'E-Summit Flagship Conclave',
    image: '/Images/events/edc-event-22.webp',
    href: '/events',
  },
  {
    id: 'pitchbiz',
    label: 'PITCHBIZ',
    title: 'PitchBiz Investment Arena',
    image: '/Images/events/edc-event-07.jpg',
    href: '/events',
  },
  {
    id: 'kriyeta',
    label: 'KRIYETA',
    title: 'Kriyeta National Hackathon',
    image: '/Images/events/edc-event-17.jpg',
    href: '/events',
  },
  {
    id: 'aiih-lab',
    label: 'AIIH LAB',
    title: 'AIIH Foundation Incubation',
    image: '/Images/events/edc-event-16.jpg',
    href: '/about',
  },
  {
    id: 'virani',
    label: 'BALAJI',
    title: 'Chandubhai Virani Masterclass',
    image: '/Past Speakers/chandu bhai virani.webp',
    href: '/#speakers',
  },
  {
    id: 'piyush',
    label: 'PIYUSH',
    title: 'Piyush Mishra Cultural Keynote',
    image: '/Past Speakers/Piyush Mishra.jpg',
    href: '/#speakers',
  },
  {
    id: 'entalks',
    label: 'ENTALKS',
    title: 'enTALKS Founder Dialogues',
    image: '/Images/events/edc-event-26.webp',
    href: '/events',
  },
  {
    id: 'anchors',
    label: 'ANCHORS',
    title: 'EDC Core Team & Anchors',
    image: '/Images/events/edc-event-27.webp',
    href: '/team',
  },
  {
    id: 'founders',
    label: 'FOUNDERS',
    title: 'Campus Startup Community',
    image: '/Images/events/edc-event-12.jpg',
    href: '/contact',
  },
];

/**
 * Original interactive footer showcase featuring expandable square thumbnails,
 * spring-damped cursor follower badge, and split-character Motion wordmark transitions.
 */
export function FooterHoverShowcase({
  items = DEFAULT_FOOTER_SHOWCASE_ITEMS,
  defaultTitle = 'EDC AITR',
  defaultSubtitle = 'Hover or focus a pillar to preview · Tap to explore',
  className,
}: FooterHoverShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const showcaseRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [badgeVisible, setBadgeVisible] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState(false);
  const isPointerGestureRef = useRef(false);
  const pointerDownInactiveRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsCompactMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const headingId = useId();

  // Raw pointer coordinates inside showcaseRef
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = prefersReducedMotion
    ? { stiffness: 2000, damping: 100, mass: 0.1 }
    : { stiffness: 380, damping: 30, mass: 0.45 };

  const cursorX = useSpring(rawX, springConfig);
  const cursorY = useSpring(rawY, springConfig);

  // Dismiss touch/keyboard selection when tapping outside the showcase or pressing Escape
  useEffect(() => {
    if (activeIndex === null) return;

    const handleDocPointerDown = (e: PointerEvent) => {
      if (showcaseRef.current && !showcaseRef.current.contains(e.target as Node)) {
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

  const updateBadgeToTile = useCallback((index: number) => {
    const container = showcaseRef.current;
    const tile = tileRefs.current[index];
    if (!container || !tile) return;
    const containerRect = container.getBoundingClientRect();
    const tileRect = tile.getBoundingClientRect();
    // Anchor top-left of the badge near the tile center so it sits cleanly at bottom-right
    rawX.set(tileRect.left - containerRect.left + tileRect.width * 0.48);
    rawY.set(tileRect.top - containerRect.top + tileRect.height * 0.48);
  }, [rawX, rawY]);

  const handleContainerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.pointerType === 'touch') return;
      const container = showcaseRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      // Subtle positive offset keeps the portrait center clear under the cursor
      rawX.set(e.clientX - rect.left + 4);
      rawY.set(e.clientY - rect.top + 4);
    },
    [rawX, rawY]
  );

  const handleStripPointerLeave = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setActiveIndex(null);
    setBadgeVisible(false);
  }, []);

  const handleTilePointerEnter = useCallback(
    (index: number, e: React.PointerEvent<HTMLAnchorElement>) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.pointerType === 'touch') return;
      setActiveIndex(index);
      setBadgeVisible(true);
    },
    []
  );

  const handleTileFocus = useCallback(
    (index: number) => {
      if (isPointerGestureRef.current) {
        isPointerGestureRef.current = false;
        return;
      }
      setActiveIndex(index);
      setBadgeVisible(true);
      updateBadgeToTile(index);
    },
    [updateBadgeToTile]
  );

  const handleTileBlur = useCallback((e: React.FocusEvent<HTMLAnchorElement>) => {
    if (stripRef.current && !stripRef.current.contains(e.relatedTarget as Node | null)) {
      setActiveIndex(null);
      setBadgeVisible(false);
    }
  }, []);

  const handleTileClick = useCallback(
    (index: number, e: React.MouseEvent<HTMLAnchorElement>) => {
      const startedInactive = pointerDownInactiveRef.current === index;
      pointerDownInactiveRef.current = null;
      isPointerGestureRef.current = false;

      // On touch devices / non-hover viewports, first tap expands & previews;
      // second tap follows the link naturally. Keyboard Enter/Space always follows immediately.
      const hasFineHover =
        typeof window !== 'undefined' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const isTouchPreviewMode =
        lastPointerTypeRef.current !== 'keyboard' &&
        (lastPointerTypeRef.current === 'touch' || !hasFineHover || isCompactMobile);

      if (isTouchPreviewMode && (startedInactive || activeIndex !== index)) {
        e.preventDefault();
        setActiveIndex(index);
        setBadgeVisible(true);
        window.requestAnimationFrame(() => updateBadgeToTile(index));
      }
    },
    [activeIndex, isCompactMobile, updateBadgeToTile]
  );

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null;
  const displayWord = (activeItem?.label || defaultTitle).toUpperCase();
  const characters = Array.from(displayWord);
  const wordKey = activeItem ? `item-${activeItem.id}` : 'idle-brand';

  return (
    <section
      ref={showcaseRef}
      aria-labelledby={headingId}
      onPointerMove={handleContainerPointerMove}
      className={cn(
        'relative flex w-full flex-col items-center justify-center overflow-visible pt-2 pb-1 sm:pt-3 sm:pb-2',
        className
      )}
    >
      {/* Floating Cursor-Tracking Action Circle */}
      <AnimatePresence>
        {badgeVisible && activeItem && (
          <motion.div
            key="cursor-action-badge"
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{
              x: cursorX,
              y: cursorY,
            }}
            className="pointer-events-none absolute top-0 left-0 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#C01E30] text-white shadow-[0_14px_34px_-6px_rgba(192,30,48,0.55)] ring-2 ring-white/25 dark:bg-[#E11D48] dark:shadow-[0_14px_34px_-6px_rgba(225,29,72,0.6)] sm:h-[88px] sm:w-[88px]"
          >
            <ArrowUpRight className="h-6 w-6 stroke-[2.25] sm:h-9 sm:w-9" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center-Aligned Expandable Thumbnail Strip */}
      <nav aria-label="Featured EDC pillars">
        <div
          ref={stripRef}
          onPointerLeave={handleStripPointerLeave}
          className="relative z-20 flex min-h-[104px] flex-wrap items-center justify-center gap-2 px-1 sm:min-h-[116px] sm:flex-nowrap sm:gap-2.5"
        >
          {items.map((item, idx) => {
            const isActive = activeIndex === idx;
            return (
              <Link
                key={item.id}
                ref={(el) => {
                  tileRefs.current[idx] = el;
                }}
                href={item.href}
                aria-label={`${item.title} (${item.label})`}
                onPointerEnter={(e) => handleTilePointerEnter(idx, e)}
                onPointerDown={(e) => {
                  lastPointerTypeRef.current = e.pointerType;
                  isPointerGestureRef.current = true;
                  pointerDownInactiveRef.current = activeIndex !== idx ? idx : null;
                }}
                onKeyDown={() => {
                  lastPointerTypeRef.current = 'keyboard';
                  isPointerGestureRef.current = false;
                  pointerDownInactiveRef.current = null;
                }}
                onFocus={() => handleTileFocus(idx)}
                onBlur={handleTileBlur}
                onClick={(e) => handleTileClick(idx, e)}
                className="group relative block shrink-0 touch-manipulation rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C01E30] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F5F8] dark:focus-visible:ring-[#FB3748] dark:focus-visible:ring-offset-[#121316]"
              >
                <div
                  className={cn(
                    'relative overflow-hidden rounded-[10px] border transition-[width,height,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    isActive
                      ? 'h-[72px] w-[72px] border-[#C01E30]/75 shadow-[0_10px_24px_-8px_rgba(192,30,48,0.4)] sm:h-[108px] sm:w-[108px] dark:border-[#FB3748]/80'
                      : 'h-[44px] w-[44px] border-black/10 bg-black/5 sm:h-[52px] sm:w-[52px] dark:border-white/15 dark:bg-white/5'
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-300',
                      isActive ? 'scale-[1.03]' : 'scale-100'
                    )}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Split-Character Kinetic Wordmark Display */}
      <div className="relative z-10 mt-3 w-full overflow-hidden text-center sm:mt-4">
        <h2
          id={headingId}
          aria-live="polite"
          className="font-display m-0 flex min-h-[1.02em] w-full items-center justify-center text-[clamp(2.9rem,15.2vw,10.75rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.045em] select-none"
        >
          <span className="sr-only">
            {activeItem ? `${activeItem.label} — ${activeItem.title}` : defaultTitle}
          </span>

          <AnimatePresence mode={isCompactMobile || prefersReducedMotion ? 'wait' : 'popLayout'} initial={false}>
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
                'inline-flex flex-nowrap items-center justify-center whitespace-nowrap transition-colors duration-150',
                activeItem
                  ? 'text-[#C01E30] dark:text-[#F43F5E]'
                  : 'text-[#111318] dark:text-[#F8F8FA]'
              )}
            >
              {isCompactMobile || prefersReducedMotion
                ? displayWord
                : characters.map((char, i) => (
                    <span key={`${wordKey}-${i}`} className="inline-block overflow-hidden py-[0.04em]">
                      <motion.span
                        className="inline-block will-change-transform"
                        initial={{ y: '55%', opacity: 0 }}
                        animate={{ y: '0%', opacity: 1 }}
                        exit={{ y: '-55%', opacity: 0 }}
                        transition={{
                          duration: 0.26,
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

        {/* Accessible Dynamic Caption / Touch Follow Link */}
        <div className="mt-2 flex min-h-[26px] items-center justify-center sm:mt-3">
          <AnimatePresence mode="wait" initial={false}>
            {activeItem ? (
              <motion.div
                key={`caption-${activeItem.id}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
              >
                <Link
                  href={activeItem.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C01E30]/25 bg-[#C01E30]/10 px-3 py-0.5 text-xs font-medium text-[#C01E30] transition-colors hover:bg-[#C01E30]/18 dark:border-[#FB7185]/45 dark:bg-[#FB3748]/20 dark:text-[#FFE4E8] dark:hover:bg-[#FB3748]/30"
                >
                  <span>{activeItem.title}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </motion.div>
            ) : (
              <motion.p
                key="caption-idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="m-0 text-xs tracking-wide text-[#55565A] dark:text-white/55"
              >
                {defaultSubtitle}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

export default FooterHoverShowcase;
