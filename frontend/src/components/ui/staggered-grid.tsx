'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight, Sparkles, X } from 'lucide-react';
import { cn } from '../../lib/utils';

gsap.registerPlugin(ScrollTrigger);

export interface InitiativeTileItem {
  code?: string;
  label: string;
  subtitle?: string;
  summary?: string;
  image?: string;
  alt?: string;
  link?: string;
}

export interface StaggeredGridProps {
  items: InitiativeTileItem[];
  centerText?: string;
  className?: string;
}

export function StaggeredGrid({
  items,
  centerText = 'Initiatives',
  className,
}: StaggeredGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const desktopGridRef = useRef<HTMLDivElement>(null);
  const mobileGridRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  const [activeBento, setActiveBento] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<InitiativeTileItem | null>(null);

  const splitText = (text: string) =>
    text.split('').map((char, i) => (
      <span
        key={i}
        className="char inline-block will-change-transform"
      >
        {char === ' ' ? '\u00A0' : char}
      </span>
    ));

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // 1. Split-character animated headline matching VengeanceUI StaggeredGrid
      if (textRef.current) {
        const chars = textRef.current.querySelectorAll('.char');
        gsap.from(chars, {
          ease: 'sine.out',
          yPercent: 140,
          autoAlpha: 0,
          stagger: {
            each: 0.035,
            from: 'center',
          },
          scrollTrigger: {
            trigger: textRef.current,
            start: 'top 95%',
            end: 'center 62%',
            scrub: 1,
          },
        });
      }

      // Helper to wire authentic column-stagger + scaling bento group for a grid element
      const animateGrid = (gridEl: HTMLDivElement | null, isMobileGrid: boolean) => {
        if (!gridEl) return;
        const gridItems = gridEl.querySelectorAll('.grid__item');
        const colStyle = getComputedStyle(gridEl).getPropertyValue('grid-template-columns');
        const numColumns = Math.max(1, colStyle.split(' ').filter(Boolean).length);
        const middleColumnIndex = Math.floor(numColumns / 2);

        const columns: Element[][] = Array.from({ length: numColumns }, () => []);
        gridItems.forEach((item) => {
          const colAttr = item.getAttribute('data-col');
          const columnIndex = colAttr !== null ? Math.min(numColumns - 1, parseInt(colAttr, 10)) : 0;
          if (columns[columnIndex]) {
            columns[columnIndex].push(item);
          }
        });

        columns.forEach((columnItems, columnIndex) => {
          if (columnItems.length === 0) return;
          const delayFactor = Math.abs(columnIndex - middleColumnIndex) * 0.16;

          const colTl = gsap.timeline({
            scrollTrigger: {
              trigger: gridEl,
              start: 'top 94%',
              end: 'center 52%',
              scrub: 1.3,
            },
          });

          colTl.from(columnItems, {
            yPercent: isMobileGrid ? 65 + delayFactor * 55 : 95 + delayFactor * 80,
            autoAlpha: 0.15,
            ease: 'sine.out',
          });

          const imgs = columnItems
            .map((item) => item.querySelector('.grid__item-img'))
            .filter(Boolean);
          if (imgs.length > 0) {
            colTl.from(
              imgs,
              {
                transformOrigin: '50% 0%',
                ease: 'sine.out',
              },
              0
            );
          }
        });

        const bentoContainer = gridEl.querySelector('.bento-container');
        if (bentoContainer) {
          gsap.to(bentoContainer, {
            y: isMobileGrid ? 6 : 16,
            scale: isMobileGrid ? 1.06 : 1.22,
            zIndex: 35,
            ease: 'power2.out',
            force3D: true,
            scrollTrigger: {
              trigger: gridEl,
              start: 'top 52%',
              end: 'bottom 45%',
              scrub: 1,
              invalidateOnRefresh: true,
            },
          });
        }
      };

      const mm = gsap.matchMedia();
      mm.add('(min-width: 640px)', () => animateGrid(desktopGridRef.current, false));
      mm.add('(max-width: 639px)', () => animateGrid(mobileGridRef.current, true));

      ScrollTrigger.refresh();
    }, root);

    return () => ctx.revert();
  }, [items.length]);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  if (!items || items.length === 0) return null;

  const bentoItems = items.slice(0, 3);

  // Desktop: 7 columns × 3 full rows (21 slots, center Bento Group at index 9 spanning cols 3-5 of middle row)
  const desktopSlots: Array<{ type: 'bento' } | { type: 'tile'; item: InitiativeTileItem; col: number }> = [];
  for (let i = 0; i < 21; i++) {
    if (i === 9) {
      desktopSlots.push({ type: 'bento' });
    } else if (i === 10 || i === 11) {
      continue; // spanned by bento col-span-3
    } else {
      desktopSlots.push({
        type: 'tile',
        item: items[i % items.length],
        col: i % 7,
      });
    }
  }

  // Mobile: 3 columns × 3 rows (top 3 tiles, middle row full-width HoverExpand Bento, bottom 3 tiles)
  const mobileTop = [0, 1, 2].map((i) => ({ item: items[(i + 3) % items.length], col: i }));
  const mobileBottom = [0, 1, 2].map((i) => ({ item: items[i % items.length], col: i }));

  const renderBentoGroup = (compact: boolean) => (
    <div
      key="bento-group"
      data-col={compact ? 1 : 3}
      className={cn(
        'grid__item bento-container relative z-20 flex items-center justify-center gap-1.5 sm:gap-2.5 h-full w-full will-change-transform',
        compact ? 'col-span-3 h-[145px]' : 'col-span-3 row-span-1'
      )}
    >
      {bentoItems.map((bentoItem, index) => {
        const isActive = activeBento === index;
        return (
          <div
            key={bentoItem.code || bentoItem.label}
            role="button"
            tabIndex={0}
            onMouseEnter={() => setActiveBento(index)}
            onFocus={() => setActiveBento(index)}
            onClick={() => {
              setActiveBento(index);
              setSelectedItem(bentoItem);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedItem(bentoItem);
              }
            }}
            className={cn(
              'relative cursor-pointer overflow-hidden rounded-xl sm:rounded-2xl h-full transition-all duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]',
              isActive ? 'bg-zinc-900 shadow-2xl' : 'bg-zinc-950'
            )}
            style={{ width: isActive ? '58%' : '21%' }}
          >
            {/* Outer subtle border overlay */}
            <div
              className={cn(
                'absolute inset-0 rounded-xl sm:rounded-2xl border z-30 pointer-events-none transition-colors duration-500',
                isActive ? 'border-white/30' : 'border-white/10'
              )}
            />

            {/* Image Background */}
            {bentoItem.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={bentoItem.image}
                alt={bentoItem.alt || bentoItem.label}
                className={cn(
                  'absolute inset-0 w-full h-full object-cover transition-all duration-700',
                  isActive ? 'opacity-95 scale-100' : 'opacity-30 scale-105 grayscale'
                )}
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/20 pointer-events-none"
            />

            {/* Active expanded text */}
            <div
              className={cn(
                'absolute inset-x-0 bottom-0 p-2.5 sm:p-4 z-20 flex items-end justify-between gap-2 transition-all duration-500',
                isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
              )}
            >
              <div className="min-w-0 text-left">
                {bentoItem.code && (
                  <span className="inline-block rounded-full bg-[#C01E30] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white mb-1">
                    {bentoItem.code}
                  </span>
                )}
                <h3 className="m-0 font-display text-xs sm:text-sm font-semibold text-white leading-tight line-clamp-1">
                  {bentoItem.label}
                </h3>
              </div>
              <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* Inactive centered label */}
            <div
              className={cn(
                'absolute inset-0 flex flex-col items-center justify-center p-1.5 text-center transition-all duration-500 z-20',
                isActive ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100'
              )}
            >
              <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#F28B95]">
                {bentoItem.code || 'EDC'}
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-white/80 line-clamp-2 leading-tight hidden sm:block">
                {bentoItem.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderTile = (item: InitiativeTileItem, col: number, key: string, compact: boolean) => (
    <figure
      key={key}
      data-col={col}
      onClick={() => setSelectedItem(item)}
      className="grid__item m-0 relative z-10 [perspective:800px] will-change-[transform,opacity] group cursor-pointer"
    >
      <div
        className={cn(
          'grid__item-img w-full h-full [backface-visibility:hidden] will-change-transform rounded-xl overflow-hidden shadow-xs border border-black/[0.08] dark:border-white/[0.1] bg-[#141518] relative flex items-end transition-all duration-500 ease-out group-hover:scale-105 group-hover:shadow-xl',
          compact ? 'aspect-[4/4.3]' : ''
        )}
      >
        {item.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt={item.alt || item.label}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-500"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15 group-hover:from-black/95 group-hover:via-black/50 transition-all duration-300"
        />

        <span className="absolute right-2 top-2 inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full bg-black/50 text-white opacity-80 group-hover:bg-[#C01E30] group-hover:opacity-100 transition-all">
          <ArrowUpRight className="h-3 w-3" />
        </span>

        <div className="relative z-10 w-full p-2 sm:p-2.5 text-left">
          {item.code && (
            <span className="block text-[8px] sm:text-[9px] font-semibold uppercase tracking-wider text-[#F28B95] leading-none mb-0.5">
              {item.code}
            </span>
          )}
          <span className="block font-display text-[11px] sm:text-xs font-semibold text-white leading-tight line-clamp-1">
            {item.label}
          </span>
        </div>
      </div>
    </figure>
  );

  return (
    <div ref={rootRef} className={cn('relative overflow-hidden w-full', className)}>
      {/* Animated Split-Char Display Banner */}
      <div className="grid place-items-center w-full py-2 sm:py-4">
        <div
          ref={textRef}
          aria-hidden="true"
          className="font-display font-bold uppercase tracking-[-0.03em] flex content-center text-[clamp(2rem,8.5vw,5.25rem)] leading-[0.85] text-[var(--color-2-mood)]/12 select-none"
        >
          {splitText(centerText)}
        </div>
      </div>

      {/* ════ DESKTOP & TABLET: Authentic Moving 7-Col Staggered Grid (3 full rows, zero blank space) ════ */}
      <div
        ref={desktopGridRef}
        className="hidden sm:grid relative w-full py-4 h-[380px] md:h-[430px] lg:h-[470px] gap-2.5 lg:gap-3 grid-cols-7 grid-rows-3"
      >
        {desktopSlots.map((slot, idx) =>
          slot.type === 'bento'
            ? renderBentoGroup(false)
            : renderTile(slot.item, slot.col, `d-tile-${idx}`, false)
        )}
      </div>

      {/* ════ MOBILE: Moving 3-Col Staggered Grid + Full-Width Center Bento Group ════ */}
      <div
        ref={mobileGridRef}
        className="grid sm:hidden relative w-full py-2 gap-2 grid-cols-3"
      >
        {mobileTop.map((slot, idx) => renderTile(slot.item, slot.col, `m-top-${idx}`, true))}
        {renderBentoGroup(true)}
        {mobileBottom.map((slot, idx) => renderTile(slot.item, slot.col, `m-bot-${idx}`, true))}
      </div>

      {/* ════ POP-UP INITIATIVE DETAILS MODAL (Mobile & Desktop) ════ */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.label}
          onClick={() => setSelectedItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md overflow-hidden rounded-t-[26px] sm:rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--color-2-mood)] shadow-2xl"
          >
            <div className="relative aspect-[16/9] w-full bg-[#111316]">
              {selectedItem.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedItem.image}
                  alt={selectedItem.alt || selectedItem.label}
                  className="h-full w-full object-cover"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20"
              />
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close initiative details"
                className="m-0 border-0 absolute right-3.5 top-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-md p-0 text-white hover:bg-black/80 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  {selectedItem.code && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C01E30] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      <Sparkles className="h-2.5 w-2.5" />
                      {selectedItem.code}
                    </span>
                  )}
                  {selectedItem.subtitle && (
                    <span className="rounded-full bg-white/15 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium text-white/90">
                      {selectedItem.subtitle}
                    </span>
                  )}
                </div>
                <h3 className="m-0 font-display text-xl font-semibold leading-tight text-white">
                  {selectedItem.label}
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {selectedItem.summary && (
                <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selectedItem.summary}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="m-0 border border-[var(--border-hairline)] rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--color-2-mood)] cursor-pointer hover:opacity-85"
                >
                  Close
                </button>
                <Link
                  href={selectedItem.link || '/events'}
                  onClick={() => setSelectedItem(null)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C01E30] hover:bg-[#9E1625] px-5 py-2 text-xs font-semibold text-white no-underline transition-colors"
                >
                  <span>Explore Program</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaggeredGrid;
