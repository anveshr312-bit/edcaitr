'use client';

import { useState, type ReactNode } from 'react';

interface EventsMobileTabsProps {
  passesCount: number;
  upcomingNode: ReactNode;
  passesNode: ReactNode;
  legacyNode: ReactNode;
}

export function EventsMobileTabs({
  passesCount,
  upcomingNode,
  passesNode,
  legacyNode,
}: EventsMobileTabsProps) {
  const [tab, setTab] = useState<'explore' | 'passes' | 'legacy'>('explore');

  return (
    <>
      {/* Mobile Segmented Tabs (keeps /events concise on narrow screens) */}
      <div
        className="md:hidden grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
        style={{ display: 'grid', gridTemplateColumns: passesCount > 0 ? 'repeat(3, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))' }}
      >
        <button
          type="button"
          onClick={() => setTab('explore')}
          className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
            tab === 'explore'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Live &amp; Upcoming
        </button>

        {passesCount > 0 && (
          <button
            type="button"
            onClick={() => setTab('passes')}
            className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
              tab === 'passes'
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                : 'bg-transparent text-[var(--text-muted)]'
            }`}
          >
            My Passes ({passesCount})
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab('legacy')}
          className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
            tab === 'legacy'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Gallery &amp; Legacy
        </button>
      </div>

      {/* Passes */}
      {passesCount > 0 && (
        <div className={tab === 'passes' ? 'block' : 'hidden md:block'}>
          {passesNode}
        </div>
      )}

      {/* Live & Upcoming */}
      <div className={tab === 'explore' ? 'block' : 'hidden md:block'}>
        {upcomingNode}
      </div>

      {/* Gallery & Legacy */}
      <div className={tab === 'legacy' ? 'block' : 'hidden md:block'}>
        {legacyNode}
      </div>
    </>
  );
}
