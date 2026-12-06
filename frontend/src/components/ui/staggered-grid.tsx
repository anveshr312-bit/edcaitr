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
  className?: string;
}

export function StaggeredGrid({ items, className }: StaggeredGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeBento, setActiveBento] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<InitiativeTileItem | null>(null);

  // Subtle column-stagger entrance on scroll without trapping layout height
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const cols = el.querySelectorAll('.stagger-tile');
      if (cols.length > 0) {
        gsap.from(cols, {
          y: 26,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      }
    }, el);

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

  const topBentoItems = items.slice(0, 3);
  const bottomStaggerItems = items.slice(3, 6);

  const mobileLeftCol = items.filter((_, i) => i % 2 === 0);
  const mobileRightCol = items.filter((_, i) => i % 2 === 1);

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {/* ════ MOBILE STAGGERED 2-COLUMN MOSAIC (< sm) — Compact, zero whitespace ════ */}
      <div className="sm:hidden grid grid-cols-2 gap-2.5 items-start">
        <div className="space-y-2.5">
          {mobileLeftCol.map((item, idx) => (
            <button
              key={item.code || item.label}
              type="button"
              onClick={() => setSelectedItem(item)}
              className={cn(
                'stagger-tile group relative m-0 border-0 block w-full overflow-hidden rounded-2xl bg-[#111316] p-0 text-left shadow-sm cursor-pointer active:scale-[0.98] transition-transform',
                idx === 0 ? 'aspect-[4/5]' : idx === 1 ? 'aspect-square' : 'aspect-[5/4]'
              )}
            >
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.image}
                  alt={item.alt || item.label}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090a0c]/95 via-[#090a0c]/35 to-black/15"
              />
              <span className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-3">
                {item.code && (
                  <span className="inline-block rounded-full bg-[#C01E30]/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white mb-1">
                    {item.code}
                  </span>
                )}
                <p className="m-0 font-display text-[13px] font-semibold leading-snug text-white line-clamp-2">
                  {item.label}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-2.5 pt-3">
          {mobileRightCol.map((item, idx) => (
            <button
              key={item.code || item.label}
              type="button"
              onClick={() => setSelectedItem(item)}
              className={cn(
                'stagger-tile group relative m-0 border-0 block w-full overflow-hidden rounded-2xl bg-[#111316] p-0 text-left shadow-sm cursor-pointer active:scale-[0.98] transition-transform',
                idx === 0 ? 'aspect-square' : idx === 1 ? 'aspect-[4/5]' : 'aspect-[5/4]'
              )}
            >
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.image}
                  alt={item.alt || item.label}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090a0c]/95 via-[#090a0c]/35 to-black/15"
              />
              <span className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-3">
                {item.code && (
                  <span className="inline-block rounded-full bg-[#C01E30]/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white mb-1">
                    {item.code}
                  </span>
                )}
                <p className="m-0 font-display text-[13px] font-semibold leading-snug text-white line-clamp-2">
                  {item.label}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ════ DESKTOP & TABLET STAGGERED BENTO COMPOSITION (>= sm) ════ */}
      <div className="hidden sm:block space-y-3.5">
        {/* Tier 1: VengeanceUI HoverExpand Interactive Bento Trio */}
        {topBentoItems.length > 0 && (
          <div className="stagger-tile flex items-stretch gap-3 h-[260px] lg:h-[300px] w-full">
            {topBentoItems.map((item, idx) => {
              const isActive = activeBento === idx;
              const widthPct =
                topBentoItems.length === 1
                  ? '100%'
                  : topBentoItems.length === 2
                    ? isActive
                      ? '65%'
                      : '35%'
                    : isActive
                      ? '56%'
                      : '22%';

              return (
                <button
                  key={item.code || item.label}
                  type="button"
                  onMouseEnter={() => setActiveBento(idx)}
                  onFocus={() => setActiveBento(idx)}
                  onClick={() => setSelectedItem(item)}
                  style={{ width: widthPct }}
                  className={cn(
                    'group relative m-0 border border-black/[0.08] dark:border-white/[0.1] overflow-hidden rounded-2xl p-0 text-left cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]',
                    isActive ? 'shadow-xl' : 'bg-[#121316]'
                  )}
                >
                  {item.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image}
                      alt={item.alt || item.label}
                      loading="eager"
                      className={cn(
                        'absolute inset-0 h-full w-full object-cover transition-all duration-700',
                        isActive ? 'scale-100 opacity-100' : 'scale-105 opacity-45 grayscale-[35%]'
                      )}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-0 transition-opacity duration-500',
                      isActive
                        ? 'bg-gradient-to-t from-black/90 via-black/35 to-black/15'
                        : 'bg-gradient-to-t from-black/90 via-black/65 to-black/45'
                    )}
                  />

                  {/* Top corner tap indicator */}
                  <span
                    className={cn(
                      'absolute right-3.5 top-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all duration-300 z-10',
                      isActive
                        ? 'bg-[#C01E30] text-white scale-100'
                        : 'bg-white/15 text-white/80 scale-90'
                    )}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>

                  {/* Active expanded footer vs Collapsed vertical/compact cue */}
                  {isActive ? (
                    <div className="absolute inset-x-0 bottom-0 p-5 z-10 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          {item.code && (
                            <span className="rounded-full bg-[#C01E30] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                              {item.code}
                            </span>
                          )}
                          {item.subtitle && (
                            <span className="text-[11px] font-medium text-white/80 truncate">
                              {item.subtitle}
                            </span>
                          )}
                        </div>
                        <h3 className="m-0 font-display text-xl lg:text-2xl font-semibold text-white tracking-tight leading-snug">
                          {item.label}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/15 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-white border border-white/20">
                        Details
                      </span>
                    </div>
                  ) : (
                    <div className="absolute inset-x-0 bottom-0 p-4 z-10">
                      {item.code && (
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#F28B95] mb-0.5">
                          {item.code}
                        </span>
                      )}
                      <span className="block font-display text-sm font-semibold text-white line-clamp-2 leading-snug">
                        {item.label}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Tier 2: Staggered 3-Column Masonry Row (tight bottom padding, zero extra whitespace) */}
        {bottomStaggerItems.length > 0 && (
          <div className="grid grid-cols-3 gap-3 pb-4">
            {bottomStaggerItems.map((item, idx) => (
              <button
                key={item.code || item.label}
                type="button"
                onClick={() => setSelectedItem(item)}
                className={cn(
                  'stagger-tile group relative m-0 border border-black/[0.08] dark:border-white/[0.1] overflow-hidden rounded-2xl bg-[#121316] p-0 text-left h-[185px] lg:h-[210px] cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl',
                  idx === 1 && 'translate-y-4'
                )}
              >
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt={item.alt || item.label}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-85 group-hover:opacity-100"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/40 to-black/15 transition-opacity"
                />

                <span className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs group-hover:bg-[#C01E30] transition-colors">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>

                <div className="absolute inset-x-0 bottom-0 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    {item.code && (
                      <span className="rounded-full bg-white/15 backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F28B95]">
                        {item.code}
                      </span>
                    )}
                    {item.subtitle && (
                      <span className="text-[11px] text-white/75 truncate">{item.subtitle}</span>
                    )}
                  </div>
                  <h3 className="m-0 font-display text-base lg:text-lg font-semibold text-white leading-snug line-clamp-1">
                    {item.label}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        )}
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
            {/* Hero Visual Header */}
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

            {/* Description & Actions */}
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
