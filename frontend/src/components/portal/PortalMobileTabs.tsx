'use client';

import { useState, type ReactNode } from 'react';

interface PortalMobileTabsProps {
  registrationsNode: ReactNode;
  announcementsNode: ReactNode | null;
  upcomingNode: ReactNode | null;
  regsCount: number;
  announcementsCount: number;
  upcomingCount: number;
}

export function PortalMobileTabs({
  registrationsNode,
  announcementsNode,
  upcomingNode,
  regsCount,
  announcementsCount,
  upcomingCount,
}: PortalMobileTabsProps) {
  const [tab, setTab] = useState<'passes' | 'notices' | 'explore'>('passes');

  const tabs = [
    { id: 'passes' as const, label: `Passes (${regsCount})` },
    ...(announcementsNode ? [{ id: 'notices' as const, label: `Notices (${announcementsCount})` }] : []),
    ...(upcomingNode ? [{ id: 'explore' as const, label: `Upcoming (${upcomingCount})` }] : []),
  ];

  return (
    <>
      {tabs.length > 1 && (
        <div
          className="md:hidden mb-4 grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
          style={{ display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl border-none py-2 px-1.5 text-xs font-semibold transition-all cursor-pointer truncate ${
                tab === t.id
                  ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                  : 'bg-transparent text-[var(--text-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className={tab === 'passes' ? 'block' : 'hidden md:block'}>
        {registrationsNode}
      </div>

      {announcementsNode && (
        <div className={tab === 'notices' ? 'block' : 'hidden md:block'}>
          {announcementsNode}
        </div>
      )}

      {upcomingNode && (
        <div className={tab === 'explore' ? 'block' : 'hidden md:block'}>
          {upcomingNode}
        </div>
      )}
    </>
  );
}
