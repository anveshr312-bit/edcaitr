'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Calendar, IndianRupee, Layers, Loader2, MapPin, Plus, QrCode, Users } from 'lucide-react';

export interface FlagshipSubEvent {
  id: string;
  title: string;
  slug: string;
  status: string;
  day_number: number | null;
  access_mode: string | null;
  starts_at: string | null;
  ends_at: string | null;
  venue: string | null;
  is_paid: boolean;
  fee_amount: number | null;
  max_capacity: number | null;
}

export interface DailyCheckinSummary {
  day_number: number;
  count: number;
}

interface FlagshipSubEventsClientProps {
  parentEvent: {
    id: string;
    title: string;
    starts_at: string | null;
    venue: string | null;
  };
  initialSubEvents: FlagshipSubEvent[];
  summary: {
    totalRegistrations: number;
    totalCheckins: number;
    verifiedRevenue: number;
    dailyCheckins: DailyCheckinSummary[];
  };
}

export default function FlagshipSubEventsClient({
  parentEvent,
  initialSubEvents,
  summary,
}: FlagshipSubEventsClientProps) {
  const [subEvents, setSubEvents] = useState<FlagshipSubEvent[]>(initialSubEvents);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [dayNumber, setDayNumber] = useState('1');
  const [accessMode, setAccessMode] = useState<'included_in_flagship' | 'separate_ticket'>('included_in_flagship');
  const [startsAt, setStartsAt] = useState(
    parentEvent.starts_at ? parentEvent.starts_at.slice(0, 16) : ''
  );
  const [venue, setVenue] = useState(parentEvent.venue ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const groupedByDay = useMemo(() => {
    const map = new Map<number, FlagshipSubEvent[]>();
    for (const item of subEvents) {
      const day = item.day_number ?? 1;
      const list = map.get(day) ?? [];
      list.push(item);
      map.set(day, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [subEvents]);

  async function handleCreateSubEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug: slug || undefined,
          event_kind: 'sub_event',
          parent_event_id: parentEvent.id,
          day_number: Number(dayNumber) || 1,
          access_mode: accessMode,
          starts_at: startsAt ? new Date(startsAt).toISOString() : null,
          venue: venue || null,
          status: 'published',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create sub-event.');

      const created: FlagshipSubEvent = {
        id: String(data.id),
        title,
        slug: data.slug ?? slug,
        status: data.status ?? 'published',
        day_number: Number(dayNumber) || 1,
        access_mode: accessMode,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: null,
        venue: venue || null,
        is_paid: false,
        fee_amount: null,
        max_capacity: null,
      };
      setSubEvents((prev) => [...prev, created]);
      setTitle('');
      setSlug('');
      setNotice(`Created sub-event "${created.title}" under Day ${created.day_number}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create sub-event.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Rolled-up Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_10px_28px_-18px_rgba(32,32,32,0.12)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#777570] dark:text-[#A39E96]">
            <span>Combined Registrations</span>
            <Users className="h-4 w-4 text-[#C51E2E]" />
          </div>
          <div className="mt-2 font-display text-[30px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
            {summary.totalRegistrations}
          </div>
          <p className="mt-1.5 mb-0 text-[11px] text-[#777570] dark:text-[#A39E96]">
            Across flagship + {subEvents.length} sub-event{subEvents.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_10px_28px_-18px_rgba(32,32,32,0.12)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#777570] dark:text-[#A39E96]">
            <span>Daily Check-ins</span>
            <QrCode className="h-4 w-4 text-[#C51E2E]" />
          </div>
          <div className="mt-2 font-display text-[30px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
            {summary.totalCheckins}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {summary.dailyCheckins.length > 0 ? (
              summary.dailyCheckins.map((d) => (
                <span
                  key={d.day_number}
                  className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2 py-0.5 text-[10px] font-medium text-[#202020] dark:text-[#F4F3EF]"
                >
                  Day {d.day_number}: {d.count}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[#777570] dark:text-[#A39E96]">No check-ins recorded yet</span>
            )}
          </div>
        </div>

        <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_10px_28px_-18px_rgba(32,32,32,0.12)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#777570] dark:text-[#A39E96]">
            <span>Verified Revenue</span>
            <IndianRupee className="h-4 w-4 text-[#C51E2E]" />
          </div>
          <div className="mt-2 font-display text-[30px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
            ₹{summary.verifiedRevenue.toLocaleString('en-IN')}
          </div>
          <p className="mt-1.5 mb-0 text-[11px] text-[#777570] dark:text-[#A39E96]">
            Combined verified payments
          </p>
        </div>
      </section>

      {/* Child Sub-Events Grouped by Day */}
      <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-sm font-semibold text-[#202020] dark:text-[#F4F3EF] flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#C51E2E]" />
            <span>Sub-Events by Day</span>
          </h2>
          <span className="text-xs text-[#777570] dark:text-[#A39E96]">
            {subEvents.length} total
          </span>
        </div>

        {groupedByDay.length === 0 ? (
          <div className="rounded-xl border border-dashed border-black/10 dark:border-white/10 p-6 text-center text-xs text-[#777570] dark:text-[#A39E96]">
            No sub-events yet. Use the form below to add Day 1 sessions, workshops, or competitions.
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByDay.map(([day, items]) => (
              <div key={day} className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#777570] dark:text-[#A39E96]">
                  Day {day}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {items.map((sub) => (
                    <Link
                      key={sub.id}
                      href={`/workspace/events/${sub.id}`}
                      className="block rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-white/60 dark:bg-[#252422] p-4 hover:border-[#C51E2E]/50 transition-colors no-underline"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-medium text-sm text-[#202020] dark:text-[#F4F3EF]">
                          {sub.title}
                        </div>
                        <span className="rounded-full bg-[#EAE7E0] dark:bg-[#32302C] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#777570] dark:text-[#A39E96]">
                          {sub.status}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#777570] dark:text-[#A39E96]">
                        {sub.starts_at && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(sub.starts_at).toLocaleString()}
                          </span>
                        )}
                        {sub.venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {sub.venue}
                          </span>
                        )}
                        <span className="rounded bg-black/[0.04] dark:bg-white/[0.06] px-1.5 py-0.5">
                          {sub.access_mode === 'separate_ticket' ? 'Separate Ticket' : 'Included in Flagship'}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create Sub-Event Form */}
      <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 border border-black/[0.04] dark:border-white/[0.06] shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)]">
        <h2 className="m-0 mb-4 text-sm font-semibold text-[#202020] dark:text-[#F4F3EF] flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#C51E2E]" />
          <span>Create Sub-Event</span>
        </h2>

        <form onSubmit={handleCreateSubEvent} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              Title <span className="text-[#C51E2E]">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slug) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '')
                  );
                }
              }}
              placeholder="e.g. Pitch Deck Workshop"
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              URL Slug <span className="text-[#C51E2E]">*</span>
            </label>
            <input
              type="text"
              required
              pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="e.g. pitch-deck-workshop"
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              Day Number
            </label>
            <input
              type="number"
              min={1}
              required
              value={dayNumber}
              onChange={(e) => setDayNumber(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              Access Mode
            </label>
            <select
              value={accessMode}
              onChange={(e) =>
                setAccessMode(e.target.value as 'included_in_flagship' | 'separate_ticket')
              }
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            >
              <option value="included_in_flagship">Included in Flagship Pass</option>
              <option value="separate_ticket">Separate Ticket</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              Starts At
            </label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#777570] dark:text-[#A39E96] mb-1">
              Venue
            </label>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Auditorium B"
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#252422] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />
          </div>

          {error && (
            <div className="sm:col-span-2 rounded-xl bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="sm:col-span-2 rounded-xl bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {notice}
            </div>
          )}

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-full bg-[#C51E2E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#A61725] disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{busy ? 'Creating...' : 'Create Sub-Event'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
