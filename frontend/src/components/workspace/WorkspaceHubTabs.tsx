'use client';

import { useState, type ReactNode } from 'react';

interface WorkspaceHubTabsProps {
  eventsNode: ReactNode;
  tasksNode: ReactNode;
  squadsNode: ReactNode;
  activeEventsCount: number;
  openTasksCount: number;
  squadsCount: number;
}

export function WorkspaceHubTabs({
  eventsNode,
  tasksNode,
  squadsNode,
  activeEventsCount,
  openTasksCount,
  squadsCount,
}: WorkspaceHubTabsProps) {
  const [tab, setTab] = useState<'events' | 'tasks' | 'squads'>('events');

  return (
    <>
      {/* Mobile Segmented Switcher */}
      <div
        className="lg:hidden grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
      >
        {(
          [
            { id: 'events', label: `Events (${activeEventsCount})` },
            { id: 'tasks', label: `Tasks (${openTasksCount})` },
            { id: 'squads', label: `Squads (${squadsCount})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer truncate ${
              tab === t.id
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                : 'bg-transparent text-[var(--text-muted)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className={tab === 'events' ? 'block' : 'hidden lg:block'}>
        {eventsNode}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        <div className={tab === 'tasks' ? 'block' : 'hidden lg:block'}>
          {tasksNode}
        </div>
        <div className={tab === 'squads' ? 'block' : 'hidden lg:block'}>
          {squadsNode}
        </div>
      </div>
    </>
  );
}
