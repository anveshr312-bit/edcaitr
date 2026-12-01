'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Loader2,
  Plus,
  QrCode,
  Search,
  Settings,
  Users,
} from 'lucide-react';

export interface WorkspaceEventItem {
  id: string;
  slug: string;
  title: string;
  status: string;
  starts_at: string | null;
  venue: string | null;
  is_paid: boolean;
  fee_amount: number | null;
}

const STATUS_STYLE: Record<string, { label: string; pill: string; color: string }> = {
  published: {
    label: 'Published',
    pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    color: 'var(--success)',
  },
  ongoing: {
    label: 'Ongoing',
    pill: 'bg-[#C01E30]/15 text-[#C01E30] dark:text-[#E67C87] border-[#C01E30]/25',
    color: 'var(--color-3-accent-personality)',
  },
  draft: {
    label: 'Draft',
    pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
    color: '#d97706',
  },
  closed: {
    label: 'Closed',
    pill: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/25',
    color: 'var(--text-muted)',
  },
  wrap_up: {
    label: 'Wrap-up',
    pill: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25',
    color: '#2563eb',
  },
  archived: {
    label: 'Archived',
    pill: 'bg-zinc-500/15 text-zinc-500 border-zinc-500/20',
    color: 'var(--text-muted)',
  },
};

export default function WorkspaceEventsClient({
  initialEvents,
}: {
  initialEvents: WorkspaceEventItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') || 'all';

  const [events, setEvents] = useState<WorkspaceEventItem[]>(initialEvents);
  const [filter, setFilter] = useState<string>(initialStatus);
  const [query, setQuery] = useState('');
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const counts = useMemo(() => {
    const map = { all: events.length, published: 0, draft: 0, ongoing: 0, closed: 0 };
    for (const ev of events) {
      if (ev.status === 'published') map.published++;
      else if (ev.status === 'draft') map.draft++;
      else if (ev.status === 'ongoing') map.ongoing++;
      else if (['closed', 'wrap_up', 'archived'].includes(ev.status)) map.closed++;
    }
    return map;
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesStatus =
        filter === 'all'
          ? true
          : filter === 'closed'
            ? ['closed', 'wrap_up', 'archived'].includes(ev.status)
            : ev.status === filter;
      const matchesQuery =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        (ev.venue ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [events, filter, query]);

  function handleFilterChange(next: string) {
    setFilter(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'all') params.delete('status');
    else params.set('status', next);
    const qs = params.toString();
    router.replace(qs ? `/workspace/events?${qs}` : '/workspace/events', { scroll: false });
  }

  async function publishDraft(id: string) {
    setPublishingId(id);
    setToast('');
    try {
      const res = await fetch(`/api/events/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not publish draft.');
      setEvents((prev) =>
        prev.map((ev) => (ev.id === id ? { ...ev, status: 'published' } : ev))
      );
      setToast('Event published live and accepting registrations.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed to publish draft.');
    } finally {
      setPublishingId(null);
    }
  }

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'published', label: 'Published', count: counts.published },
    { id: 'draft', label: 'Drafts', count: counts.draft },
    { id: 'ongoing', label: 'Ongoing', count: counts.ongoing },
    { id: 'closed', label: 'Past', count: counts.closed },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Header & Dual Actions (Create Event + Drafts) */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87] mb-1.5">
              <Link href="/workspace" className="hover:underline">Workspace</Link>
              <span>/</span>
              <span>Events Desk</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Event Management
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/workspace/events/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C01E30] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#9E1625] transition-all min-h-[40px]"
            >
              <Plus className="h-4 w-4" />
              <span>Create Event</span>
            </Link>
            <button
              type="button"
              onClick={() => handleFilterChange(filter === 'draft' ? 'all' : 'draft')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-all min-h-[40px] ${
                filter === 'draft'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--text-primary)] hover:border-amber-500/50'
              }`}
            >
              <FileEdit className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Drafts</span>
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                {counts.draft}
              </span>
            </button>
          </div>
        </div>

        {/* Filter Tabs + Search Bar */}
        <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleFilterChange(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all min-h-[34px] border ${
                    active
                      ? 'bg-[#C01E30] text-white border-[#C01E30] shadow-xs'
                      : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-[var(--surface)] text-[var(--text-muted)]'}`}>
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events…"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
        >
          {toast}
        </div>
      )}

      {/* Event Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            {filter === 'draft'
              ? 'No event drafts saved right now.'
              : 'No events match your current filter.'}
          </p>
          <div className="flex justify-center gap-2">
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
              >
                Show All Events
              </button>
            )}
            <Link
              href="/workspace/events/new"
              className="rounded-xl bg-[#C01E30] px-4 py-2 text-xs font-bold text-white"
            >
              + Create Event
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((ev) => {
            const st = STATUS_STYLE[ev.status] ?? {
              label: ev.status,
              pill: 'bg-zinc-500/15 text-zinc-500 border-zinc-500/20',
              color: 'var(--text-muted)',
            };
            const isDraft = ev.status === 'draft';
            const canCheckin = ev.status === 'published' || ev.status === 'ongoing';

            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 shadow-xs hover:border-[var(--border-strong)] transition-all gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${st.pill}`}>
                      {st.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                      {ev.is_paid ? `₹${ev.fee_amount}` : 'Free'}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                    {ev.title}
                  </h2>

                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {ev.starts_at
                      ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Date TBA'}
                    {ev.venue ? ` · ${ev.venue}` : ''}
                  </p>
                </div>

                {/* 1-Tap Operational Actions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--border-hairline)]">
                  {isDraft ? (
                    <>
                      <button
                        type="button"
                        disabled={publishingId === ev.id}
                        onClick={() => void publishDraft(ev.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 min-h-[34px]"
                      >
                        {publishingId === ev.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Publish Live</span>
                      </button>
                      <Link
                        href={`/workspace/events/${ev.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] min-h-[34px]"
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        <span>Edit Draft</span>
                      </Link>
                    </>
                  ) : (
                    <>
                      {canCheckin && (
                        <Link
                          href={`/workspace/events/${ev.id}/checkin`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C01E30] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#9E1625] min-h-[34px]"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Scan QR</span>
                        </Link>
                      )}
                      <Link
                        href={`/workspace/events/${ev.id}/registrations`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C01E30]/50 min-h-[34px]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Regs</span>
                      </Link>
                      <Link
                        href={`/workspace/events/${ev.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C01E30]/50 min-h-[34px]"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </Link>
                      <Link
                        href={`/events/${ev.slug}`}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[#C01E30] min-h-[34px]"
                        title="Open Public Event Page"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
