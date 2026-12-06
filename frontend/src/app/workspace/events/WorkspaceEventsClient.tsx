'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Loader2,
  MapPin,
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

const STATUS_STYLE: Record<string, { label: string; badge: string }> = {
  published: {
    label: 'Published',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  ongoing: {
    label: 'Ongoing',
    badge: 'bg-[#C51E2E]/12 text-[#C51E2E]',
  },
  draft: {
    label: 'Draft',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  closed: {
    label: 'Closed',
    badge: 'bg-[#EAE7E0] dark:bg-[#2A2825] text-[#777570]',
  },
  wrap_up: {
    label: 'Wrap-up',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  archived: {
    label: 'Archived',
    badge: 'bg-[#EAE7E0] dark:bg-[#2A2825] text-[#777570]',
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
    <div className="space-y-5">
      {/* Open Typography Header Band */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between pt-1">
        <div>
          <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.08] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
            Events Desk
          </h1>
          <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
            Create productions, manage registrations, squads, tasks &amp; gate check-ins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/workspace/events/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-2 text-xs sm:text-[13px] font-medium text-white no-underline shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Create Event</span>
          </Link>
          <button
            type="button"
            onClick={() => handleFilterChange(filter === 'draft' ? 'all' : 'draft')}
            className={`m-0 border-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-[13px] font-medium cursor-pointer transition-colors ${
              filter === 'draft'
                ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                : 'bg-[#FCFBF8] dark:bg-[#242321] text-[#202020] dark:text-[#F4F3EF] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.08)]'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5 text-[#C51E2E]" />
            <span>Drafts</span>
            <span className="rounded-full bg-[#EAE7E0] dark:bg-[#32302C] px-2 py-0.5 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
              {counts.draft}
            </span>
          </button>
        </div>
      </section>

      {/* Filter & Search Bar Panel */}
      <section className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-3 sm:p-4 shadow-[0_12px_30px_-16px_rgba(32,32,32,0.1)] border border-black/[0.04] dark:border-white/[0.06] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleFilterChange(t.id)}
                className={`m-0 border-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                    : 'bg-[#F4F3EF] dark:bg-[#171614] text-[#777570] dark:text-[#A39E96] hover:text-[#202020]'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    active
                      ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#202020]'
                      : 'bg-[#EAE7E0] dark:bg-[#2A2825]'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#777570]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search event title or venue…"
            className="w-full rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] pl-8 pr-3.5 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] placeholder:text-[#777570] focus:border-[#C51E2E] focus:outline-none"
          />
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="rounded-[16px] bg-emerald-500/12 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {toast}
        </div>
      )}

      {/* Event Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-10 text-center space-y-3 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
          <p className="m-0 text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
            {filter === 'draft'
              ? 'No event drafts saved right now.'
              : 'No events match your current filter.'}
          </p>
          <div className="flex justify-center gap-2">
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Show All Events
              </button>
            )}
            <Link
              href="/workspace/events/new"
              className="rounded-full bg-[#C51E2E] px-4 py-2 text-xs font-medium text-white no-underline"
            >
              + Create Event
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((ev) => {
            const st = STATUS_STYLE[ev.status] ?? {
              label: ev.status,
              badge: 'bg-[#EAE7E0] text-[#777570]',
            };
            const isDraft = ev.status === 'draft';
            const canCheckin = ev.status === 'published' || ev.status === 'ongoing';
            const dateStr = ev.starts_at
              ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  timeZone: 'Asia/Kolkata',
                })
              : 'Date TBA';

            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between gap-4 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${st.badge}`}>
                      {st.label}
                    </span>
                    <span className="rounded-full bg-[#F4F3EF] dark:bg-[#171614] px-2.5 py-0.5 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {ev.is_paid ? `₹${ev.fee_amount}` : 'Free'}
                    </span>
                  </div>

                  <Link
                    href={`/workspace/events/${ev.id}`}
                    className="block font-display text-[17px] font-medium leading-snug text-[#202020] dark:text-[#F4F3EF] hover:text-[#C51E2E] no-underline line-clamp-2"
                  >
                    {ev.title}
                  </Link>

                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2 space-y-1 text-[11px] text-[#777570] dark:text-[#A39E96]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>{dateStr}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{ev.venue || 'Venue TBA'}</span>
                    </div>
                  </div>
                </div>

                {/* Operational Pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                  {isDraft ? (
                    <>
                      <button
                        type="button"
                        disabled={publishingId === ev.id}
                        onClick={() => void publishDraft(ev.id)}
                        className="m-0 border-0 inline-flex items-center gap-1 rounded-full bg-[#242424] hover:bg-[#C51E2E] px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                      >
                        {publishingId === ev.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Publish</span>
                      </button>
                      <Link
                        href={`/workspace/events/${ev.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:opacity-85"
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
                          className="inline-flex items-center gap-1 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-3.5 py-1.5 text-xs font-medium text-white no-underline"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Scan QR</span>
                        </Link>
                      )}
                      <Link
                        href={`/workspace/events/${ev.id}/registrations`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#242424] hover:text-white transition-colors"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Regs</span>
                      </Link>
                      <Link
                        href={`/workspace/events/${ev.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#242424] hover:text-white transition-colors"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </Link>
                      <Link
                        href={`/events/${ev.slug}`}
                        title="Open Public Event Page"
                        className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F3EF] dark:bg-[#171614] text-[#777570] hover:text-[#C51E2E] no-underline"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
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
