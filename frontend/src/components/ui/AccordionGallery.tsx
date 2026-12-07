'use client';

import React, { useRef, useEffect, useState, useCallback, type CSSProperties } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';

import './AccordionGallery.css';

export interface AccordionGalleryItem {
  image: string;
  label?: string;
  sublabel?: string;
  link?: string;
  alt?: string;
}

export interface AccordionGalleryProps {
  items?: AccordionGalleryItem[];
  defaultIndex?: number;
  accentColor?: string;
  overlayColor?: string;
  textColor?: string;
  height?: number;
  gap?: number;
  radius?: number;
  expandRatio?: number;
  orientation?: 'horizontal' | 'vertical';
  duration?: number;
  ease?: string;
  parallax?: number;
  tilt?: number;
  stagger?: number;
  trigger?: 'hover' | 'click';
  showLabels?: boolean;
  grayscale?: boolean;
  className?: string;
}

const DEFAULT_ITEMS: AccordionGalleryItem[] = [
  { image: 'https://picsum.photos/id/1015/900/1200', label: 'Canyon', link: '#' },
  { image: 'https://picsum.photos/id/1018/900/1200', label: 'Ridgeline', link: '#' },
  { image: 'https://picsum.photos/id/1039/900/1200', label: 'Falls', link: '#' },
  { image: 'https://picsum.photos/id/1043/900/1200', label: 'Harbour', link: '#' },
  { image: 'https://picsum.photos/id/1044/900/1200', label: 'Skyline', link: '#' },
];

export const AccordionGallery: React.FC<AccordionGalleryProps> = ({
  items = DEFAULT_ITEMS,
  defaultIndex = 2,
  accentColor = '#ffffff',
  overlayColor = '#060010',
  textColor = '#ffffff',
  height = 460,
  gap = 10,
  radius = 16,
  expandRatio = 0.52,
  orientation = 'horizontal',
  duration = 0.6,
  ease = 'power3.out',
  parallax = 0.5,
  tilt = 8,
  stagger = 0.06,
  trigger = 'hover',
  showLabels = true,
  grayscale = true,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<Array<HTMLElement | null>>([]);
  const mediaRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const textRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const firstRunRef = useRef(true);
  const mediaSizeRef = useRef(320);

  const count = items.length;
  const [mounted, setMounted] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [active, setActive] = useState(() =>
    count > 0 ? Math.min(Math.max(defaultIndex, 0), count - 1) : 0
  );

  useEffect(() => {
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setIsCompactMobile(mobileMq.matches);
      setPrefersReduced(motionMq.matches);
      setMounted(true);
    };
    sync();
    mobileMq.addEventListener('change', sync);
    motionMq.addEventListener('change', sync);
    return () => {
      mobileMq.removeEventListener('change', sync);
      motionMq.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (count > 0 && active >= count) {
      setActive(count - 1);
    }
  }, [count, active]);

  const vertical = orientation === 'vertical';

  const applyLayout = useCallback(
    (animate: boolean) => {
      if (!mounted) return;
      const panels = panelRefs.current.slice(0, count);
      if (!panels.length) return;

      tlRef.current?.kill();

      // Mobile / narrow tablets (< 768px) rely solely on clean CSS height transitions; clear any GSAP inline props
      if (isCompactMobile) {
        panels.forEach((panel, i) => {
          if (panel) gsap.set(panel, { clearProps: 'all' });
          const media = mediaRefs.current[i];
          if (media) gsap.set(media, { clearProps: 'all' });
          const bar = barRefs.current[i];
          const text = textRefs.current[i];
          if (bar) gsap.set(bar, { clearProps: 'all' });
          if (text) gsap.set(text, { clearProps: 'all' });
        });
        return;
      }

      const r = Math.min(Math.max(expandRatio, 0.2), 0.9);
      const grow = count > 1 ? (r * (count - 1)) / (1 - r) : 1;
      const mediaSize = mediaSizeRef.current;

      const dur = animate && !prefersReduced ? duration : 0;
      const tl = gsap.timeline();

      panels.forEach((panel, i) => {
        if (!panel) return;
        const isActive = i === active;
        const media = mediaRefs.current[i];
        const bar = barRefs.current[i];
        const text = textRefs.current[i];

        const rot = isActive ? 0 : i < active ? tilt : -tilt;
        const rotProp = vertical ? { rotateX: -rot, rotateY: 0 } : { rotateY: rot, rotateX: 0 };

        tl.to(panel, { flexGrow: isActive ? grow : 1, ...rotProp, duration: dur, ease }, 0);

        if (media) {
          const drift = Math.max(-1.5, Math.min(1.5, active - i));
          const shift = drift * parallax * mediaSize * 0.06;
          const gray = grayscale ? (isActive ? 0 : 1) : 0;
          tl.to(
            media,
            {
              xPercent: -50,
              yPercent: -50,
              x: vertical ? 0 : isActive ? 0 : shift,
              y: vertical ? (isActive ? 0 : shift) : 0,
              '--ag-gray': gray,
              '--ag-dim': isActive ? 0 : 0.35,
              duration: dur,
              ease,
            } as gsap.TweenVars,
            0
          );
        }

        if (showLabels && bar && text) {
          if (isActive) {
            tl.to(
              [bar, text],
              { opacity: 1, x: 0, duration: dur, ease, stagger: prefersReduced ? 0 : stagger },
              0
            );
          } else {
            tl.to([bar, text], { opacity: 0, x: -14, duration: dur * 0.6, ease }, 0);
          }
        }
      });

      tlRef.current = tl;
    },
    [
      mounted,
      active,
      count,
      expandRatio,
      duration,
      ease,
      vertical,
      isCompactMobile,
      tilt,
      parallax,
      grayscale,
      showLabels,
      stagger,
      prefersReduced,
    ]
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el || count === 0 || !mounted) return;

    const measure = () => {
      if (isCompactMobile) {
        applyLayout(false);
        return;
      }
      const rect = el.getBoundingClientRect();
      const total = vertical ? rect.height : rect.width;
      const usable = Math.max(total - gap * (count - 1), 120);
      const size = Math.max(140, usable * Math.min(Math.max(expandRatio, 0.2), 0.9) * 1.22);
      mediaSizeRef.current = size;
      el.style.setProperty('--ag-media-size', `${size}px`);
      applyLayout(!firstRunRef.current);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted, applyLayout, gap, count, expandRatio, vertical, isCompactMobile]);

  useEffect(() => {
    if (!mounted) return;
    applyLayout(!firstRunRef.current);
    firstRunRef.current = false;
  }, [mounted, applyLayout]);

  useEffect(
    () => () => {
      tlRef.current?.kill();
    },
    []
  );

  if (count === 0) return null;

  const handleEnter = (i: number, e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || isCompactMobile) return;
    if (trigger === 'hover') setActive(i);
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (i + 1) % count;
      setActive(next);
      panelRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (i - 1 + count) % count;
      setActive(prev);
      panelRefs.current[prev]?.focus();
    }
  };

  const rootStyle = {
    '--ag-accent': accentColor,
    '--ag-overlay': overlayColor,
    '--ag-text': textColor,
    '--ag-gap': `${gap}px`,
    '--ag-radius': `${radius}px`,
    height: orientation === 'vertical' ? `${Math.round(height * 1.6)}px` : `${height}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={`accordion-gallery${vertical ? ' accordion-gallery--vertical' : ''}${className ? ` ${className}` : ''}`}
      style={rootStyle}
      role="list"
      aria-label="Initiatives image accordion gallery"
    >
      {items.map((item, i) => {
        const isActive = i === active;
        const panelClass = `ag-panel${isActive ? ' ag-panel--active' : ''}`;
        const panelStyle = { borderRadius: `${radius}px` };
        const isInternal = Boolean(item.link && item.link.startsWith('/'));

        const content = (
          <>
            <span className="ag-panel__frame">
              <span
                className="ag-panel__media"
                ref={(el) => {
                  mediaRefs.current[i] = el;
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.alt || item.label || ''} draggable={false} />
              </span>
              <span className="ag-panel__overlay" aria-hidden="true" />
            </span>
            {showLabels && (
              <span className="ag-panel__label">
                <span
                  className="ag-panel__bar"
                  aria-hidden="true"
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                />
                <span
                  className="ag-panel__meta"
                  ref={(el) => {
                    textRefs.current[i] = el;
                  }}
                >
                  <span className="ag-panel__text">{item.label}</span>
                  {item.sublabel && <span className="ag-panel__subtext">{item.sublabel}</span>}
                </span>
                {isCompactMobile && isActive && item.link ? (
                  isInternal ? (
                    <Link
                      href={item.link}
                      onClick={(e) => e.stopPropagation()}
                      className="ag-panel__mobile-action ag-panel__mobile-action--open"
                    >
                      Open ↗
                    </Link>
                  ) : (
                    <a
                      href={item.link}
                      onClick={(e) => e.stopPropagation()}
                      className="ag-panel__mobile-action ag-panel__mobile-action--open"
                    >
                      Open ↗
                    </a>
                  )
                ) : (
                  <span className="ag-panel__mobile-action ag-panel__mobile-action--expand" aria-hidden="true">
                    {isActive ? 'Active' : 'View'}
                  </span>
                )}
              </span>
            )}
          </>
        );

        // On mobile (< 768px), separate the full-card expand button from the sibling "Open ↗" link
        // so there are zero nested interactive elements and zero accidental redirects on tap.
        if (isCompactMobile || !item.link) {
          return (
            <div
              key={`${item.label ?? 'panel'}-${i}`}
              ref={(el) => {
                panelRefs.current[i] = el;
              }}
              className={panelClass}
              style={panelStyle}
              role="listitem"
            >
              <button
                type="button"
                onClick={() => setActive(i)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                aria-expanded={isActive}
                aria-label={item.label || item.alt || `Initiative ${i + 1}`}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none"
              />
              {content}
            </div>
          );
        }

        if (isInternal && item.link) {
          return (
            <Link
              key={`${item.label ?? 'panel'}-${i}`}
              ref={(el) => {
                panelRefs.current[i] = el;
              }}
              href={item.link}
              className={panelClass}
              style={panelStyle}
              onClick={(e) => {
                if (i !== active) {
                  e.preventDefault();
                  setActive(i);
                }
              }}
              onPointerEnter={(e) => handleEnter(i, e)}
              onFocus={() => setActive(i)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              role="listitem"
              aria-current={isActive ? 'true' : undefined}
              aria-label={item.label || item.alt || `Initiative ${i + 1}`}
            >
              {content}
            </Link>
          );
        }

        return (
          <a
            key={`${item.label ?? 'panel'}-${i}`}
            ref={(el) => {
              panelRefs.current[i] = el;
            }}
            href={item.link}
            className={panelClass}
            style={panelStyle}
            onClick={(e) => {
              if (i !== active) {
                e.preventDefault();
                setActive(i);
              }
            }}
            onPointerEnter={(e) => handleEnter(i, e)}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            role="listitem"
            aria-current={isActive ? 'true' : undefined}
            aria-label={item.label || item.alt || `Initiative ${i + 1}`}
          >
            {content}
          </a>
        );
      })}
    </div>
  );
};

export default AccordionGallery;
