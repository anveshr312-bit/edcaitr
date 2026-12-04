'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sliders,
  X,
  XCircle,
} from 'lucide-react';

export interface CalendarEvent {
  id: string;
  title: string;
  slug: string;
  starts_at: string | null;
  ends_at: string | null;
  venue: string | null;
  status: 'draft' | 'published' | 'ongoing' | 'completed' | 'archived' | 'cancelled';
  planning_stage?: string;
  planning_progress?: number;
  cancellation_reason?: string | null;
}

interface Props {
  userRole: string;
  userDomain: string | null;
}

const STAGE_CONFIG: Record<
  string,
  { label: string; shortLabel: string; badgeClass: string; color: string }
> = {
  concept: {
    label: 'Concept & Scoping',
    shortLabel: 'Concept',
    badgeClass: 'border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
    color: '#71717A',
  },
  speaker_curation: {
    label: 'Speaker & Jury Curation',
    shortLabel: 'Speakers',
    badgeClass: 'border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400',
    color: '#3B82F6',
  },
  permissions_venue: {
    label: 'Venue & Institutional Approvals',
    shortLabel: 'Approvals',
    badgeClass: 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    color: '#D97706',
  },
  marketing_ready: {
    label: 'Marketing & Registrations Ready',
    shortLabel: 'Marketing',
    badgeClass: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    color: '#059669',
  },
  live_ready: {
    label: 'Execution & Live Production',
    shortLabel: 'Live',
    badgeClass: 'border-[#C01E30]/25 bg-[#C01E30]/10 text-[#C01E30] dark:text-[#E67C87]',
    color: '#C01E30',
  },
  concluded: {
    label: 'Concluded & Archived',
    shortLabel: 'Concluded',
    badgeClass: 'border-zinc-500/20 bg-zinc-500/10 text-zinc-500',
    color: '#6B7280',
  },
  cancelled: {
    label: 'Cancelled / Rescheduled',
    shortLabel: 'Cancelled',
    badgeClass: 'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400',
    color: '#E11D48',
  },
};

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function EventCalendar({ userRole, userDomain }: Props) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'calendar' | 'pipeline'>('calendar');
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toDateKey(new Date()));
  const [mobileShowAllMonth, setMobileShowAllMonth] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');

  // Modal / Quick Preview state
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [previewEvent, setPreviewEvent] = useState<CalendarEvent | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formVenue, setFormVenue] = useState('Acropolis Main Auditorium, Indore');
  const [formStage, setFormStage] = useState('concept');
  const [formProgress, setFormProgress] = useState(15);
  const [formCancelReason, setFormCancelReason] = useState('');

  // Strictly permitted for Programs & Experiences coordinators, Advisors, and Director
  const canManage =
    userRole === 'director' ||
    userRole === 'advisor' ||
    (userRole === 'core_team' && userDomain === 'programs_experiences');

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/workspace/events/calendar', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events ?? []);
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchEvents();
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/workspace/events/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle.trim(),
          starts_at: formDate ? new Date(formDate).toISOString() : null,
          venue: formVenue.trim(),
          planning_stage: formStage,
          planning_progress: formProgress,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to schedule event.');

      setActionMsg({ text: 'Upcoming event added to calendar successfully.' });
      setIsCreating(false);
      setFormTitle('');
      setFormDate('');
      void fetchEvents();
    } catch (err: unknown) {
      setActionMsg({
        text: err instanceof Error ? err.message : 'Scheduling failed.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/workspace/events/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: editingEvent.id,
          planning_stage: formStage,
          planning_progress: formProgress,
          cancellation_reason: formStage === 'cancelled' ? formCancelReason : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to update progress.');

      setActionMsg({ text: 'Planning status updated successfully.' });
      setEditingEvent(null);
      void fetchEvents();
    } catch (err: unknown) {
      setActionMsg({
        text: err instanceof Error ? err.message : 'Update failed.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = (ev: CalendarEvent) => {
    setPreviewEvent(null);
    setEditingEvent(ev);
    setFormStage(ev.planning_stage ?? 'concept');
    setFormProgress(ev.planning_progress ?? 20);
    setFormCancelReason(ev.cancellation_reason ?? '');
    setActionMsg(null);
  };

  const handleEventClick = (ev: CalendarEvent) => {
    if (canManage) {
      openEditModal(ev);
    } else {
      setPreviewEvent(ev);
    }
  };

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      const st = ev.planning_stage || 'concept';
      const isCancelled = ev.status === 'cancelled' || st === 'cancelled';
      const matchesStage =
        stageFilter === 'all' ||
        (stageFilter === 'cancelled' ? isCancelled : !isCancelled && st === stageFilter);
      const matchesQuery =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        (ev.venue ?? '').toLowerCase().includes(q);
      return matchesStage && matchesQuery;
    });
  }, [events, searchQuery, stageFilter]);

  const stats = useMemo(() => {
    const liveCount = events.filter(
      (e) => e.planning_stage === 'live_ready' || e.status === 'ongoing'
    ).length;
    const prepCount = events.filter(
      (e) =>
        e.status !== 'cancelled' &&
        e.planning_stage !== 'cancelled' &&
        e.planning_stage !== 'concluded' &&
        e.planning_stage !== 'live_ready'
    ).length;
    const cancelledCount = events.filter(
      (e) => e.status === 'cancelled' || e.planning_stage === 'cancelled'
    ).length;
    return { total: events.length, liveCount, prepCount, cancelledCount };
  }, [events]);

  // Month navigation helpers
  const nextMonth = () => {
    const next = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
    setCurrentMonth(next);
    setMobileShowAllMonth(true);
  };
  const prevMonth = () => {
    const prev = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
    setCurrentMonth(prev);
    setMobileShowAllMonth(true);
  };
  const jumpToday = () => {
    const now = new Date();
    setCurrentMonth(now);
    setSelectedDayKey(toDateKey(now));
    setMobileShowAllMonth(false);
  };

  // Calendar Grid generation
  const monthData = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      const dayDate = new Date(year, month, d);
      const dayKey = toDateKey(dayDate);
      const dayEvents = filteredEvents.filter((e) => {
        if (!e.starts_at) return false;
        const evDate = new Date(e.starts_at);
        return (
          evDate.getFullYear() === year &&
          evDate.getMonth() === month &&
          evDate.getDate() === d
        );
      });
      days.push({ day: d, date: dayDate, key: dayKey, events: dayEvents });
    }
    return days;
  }, [currentMonth, filteredEvents]);

  const monthEvents = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    return filteredEvents.filter((e) => {
      if (!e.starts_at) return false;
      const d = new Date(e.starts_at);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }, [currentMonth, filteredEvents]);

  const unscheduledEvents = useMemo(
    () => filteredEvents.filter((e) => !e.starts_at),
    [filteredEvents]
  );

  const mobileDisplayedEvents = useMemo(() => {
    if (mobileShowAllMonth) return monthEvents;
    return monthEvents.filter((e) => e.starts_at && toDateKey(new Date(e.starts_at)) === selectedDayKey);
  }, [mobileShowAllMonth, monthEvents, selectedDayKey]);

  const monthLabel = currentMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const renderEventCard = (ev: CalendarEvent) => {
    const stage = ev.planning_stage || 'concept';
    const stageMeta = STAGE_CONFIG[stage] || STAGE_CONFIG.concept;
    const isCancelled = ev.status === 'cancelled' || stage === 'cancelled';
    const formattedDate = ev.starts_at
      ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Date to be finalized';

    return (
      <article
        key={ev.id}
        className={`rounded-xl border p-4 sm:p-5 transition-colors bg-[var(--surface)] ${
          isCancelled
            ? 'border-rose-500/30 bg-rose-500/[0.04]'
            : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${stageMeta.badgeClass}`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: stageMeta.color }}
                />
                <span>{stageMeta.label}</span>
              </span>

              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5 text-[#C01E30] shrink-0" />
                <span>{formattedDate}</span>
              </span>
            </div>

            <h3
              className={`text-base sm:text-lg font-semibold leading-snug ${
                isCancelled ? 'line-through text-[var(--text-muted)]' : 'text-[var(--color-2-mood)]'
              }`}
            >
              {ev.title}
            </h3>

            {ev.venue && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{ev.venue}</span>
              </div>
            )}

            {isCancelled && ev.cancellation_reason && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                <strong className="block font-semibold">Official Notice:</strong>
                <span>{ev.cancellation_reason}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 w-full md:w-[240px] shrink-0">
            {!isCancelled && (
              <div className="w-full space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[var(--text-muted)]">Readiness</span>
                  <span className="font-mono font-semibold text-[#C01E30] tabular-nums">
                    {ev.planning_progress || 0}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden border border-[var(--border-hairline)]">
                  <div
                    className="h-full bg-[#C01E30] rounded-full transition-all"
                    style={{ width: `${ev.planning_progress || 0}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {canManage && (
                <button
                  type="button"
                  onClick={() => openEditModal(ev)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--color-2-mood)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  <Sliders className="h-3.5 w-3.5 shrink-0" />
                  <span>Progress</span>
                </button>
              )}

              <Link
                href={`/workspace/events/${ev.id}`}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors ${
                  !canManage ? 'col-span-2 w-full' : ''
                }`}
              >
                <span>Open Event</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Calendar Header Band + KPIs + Filters */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#C01E30] mb-1">
              Programs &amp; Experiences Calendar
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-2-mood)]">
              Event Pipeline &amp; Schedule
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 max-w-2xl">
              Track campus dates, planning stages, and readiness across all domains.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-[var(--surface)] text-[var(--color-2-mood)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pipeline')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  viewMode === 'pipeline'
                    ? 'bg-[var(--surface)] text-[var(--color-2-mood)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Agenda ({filteredEvents.length})</span>
              </button>
            </div>

            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setIsCreating(true);
                  setActionMsg(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C01E30] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Schedule</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact 4-KPI Strip */}
        <div className="grid grid-cols-4 gap-2 border-y border-[var(--border-hairline)] py-3 text-center">
          <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1.5">
            <div className="font-mono text-base sm:text-lg font-semibold text-[var(--color-2-mood)] tabular-nums">
              {stats.total}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">Total</div>
          </div>
          <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1.5">
            <div className="font-mono text-base sm:text-lg font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
              {stats.prepCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">In Prep</div>
          </div>
          <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1.5">
            <div className="font-mono text-base sm:text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {stats.liveCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">Live</div>
          </div>
          <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1.5">
            <div className="font-mono text-base sm:text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
              {stats.cancelledCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">Cancelled</div>
          </div>
        </div>

        {/* Quick Search & Stage Filter Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative sm:w-64 shrink-0">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event or venue…"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: 'all', label: 'All' },
              { id: 'concept', label: 'Concept' },
              { id: 'speaker_curation', label: 'Speakers' },
              { id: 'permissions_venue', label: 'Approvals' },
              { id: 'marketing_ready', label: 'Marketing' },
              { id: 'live_ready', label: 'Live' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStageFilter(pill.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  stageFilter === pill.id
                    ? 'bg-[#C01E30] border-[#C01E30] text-white'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionMsg && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold ${
            actionMsg.isError
              ? 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400'
              : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {actionMsg.isError ? (
            <XCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#C01E30]" />
          <p className="mt-3 text-xs text-[var(--text-muted)]">Loading calendar…</p>
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden shadow-xs">
            {/* Month Toolbar */}
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3.5 bg-[var(--surface-subtle)]">
              <h2 className="text-base sm:text-lg font-semibold text-[var(--color-2-mood)]">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={jumpToday}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 text-center text-[11px] font-medium text-[var(--text-muted)] py-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* MOBILE COMPACT DATE PICKER GRID (md:hidden) */}
            <div className="md:hidden grid grid-cols-7 divide-x divide-y divide-[var(--border-hairline)]">
              {monthData.map((cell, idx) => {
                if (!cell) {
                  return <div key={`m-empty-${idx}`} className="h-12 bg-[var(--surface-subtle)]/30" />;
                }
                const isToday = cell.key === toDateKey(new Date());
                const isSelected = !mobileShowAllMonth && cell.key === selectedDayKey;
                return (
                  <button
                    key={`m-day-${cell.day}`}
                    type="button"
                    onClick={() => {
                      setSelectedDayKey(cell.key);
                      setMobileShowAllMonth(false);
                    }}
                    className={`h-12 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#C01E30]/12 text-[#C01E30]'
                        : isToday
                        ? 'bg-[var(--surface-subtle)] font-semibold'
                        : 'hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums ${
                        isToday
                          ? 'bg-[#C01E30] text-white font-semibold'
                          : isSelected
                          ? 'font-bold text-[#C01E30]'
                          : 'text-[var(--color-2-mood)]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-0.5 h-1.5">
                      {cell.events.slice(0, 3).map((ev) => {
                        const meta = STAGE_CONFIG[ev.planning_stage || 'concept'] || STAGE_CONFIG.concept;
                        return (
                          <span
                            key={ev.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* DESKTOP FULL MONTH GRID (hidden md:grid) */}
            <div className="hidden md:grid grid-cols-7 auto-rows-fr divide-x divide-y divide-[var(--border-hairline)]">
              {monthData.map((cell, idx) => {
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[112px] bg-[var(--surface-subtle)]/30 p-2 opacity-60"
                    />
                  );
                }

                const isToday = cell.key === toDateKey(new Date());

                return (
                  <div
                    key={`day-${cell.day}`}
                    className={`min-h-[112px] p-2 transition-colors hover:bg-[var(--surface-subtle)]/50 flex flex-col justify-between ${
                      isToday ? 'bg-[#C01E30]/[0.04]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          isToday
                            ? 'bg-[#C01E30] text-white'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {cell.events.length > 0 && (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {cell.events.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 space-y-1.5 flex-1 overflow-y-auto max-h-[96px]">
                      {cell.events.map((ev) => {
                        const stage = ev.planning_stage || 'concept';
                        const stageMeta = STAGE_CONFIG[stage] || STAGE_CONFIG.concept;
                        const isCancelled = ev.status === 'cancelled' || stage === 'cancelled';

                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => handleEventClick(ev)}
                            style={{ borderLeftColor: stageMeta.color, borderLeftWidth: 3 }}
                            className={`w-full group rounded-md border px-2 py-1 text-left transition-colors cursor-pointer ${
                              isCancelled
                                ? 'border-rose-500/25 bg-rose-500/10 opacity-75'
                                : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[#C01E30]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`truncate text-[11px] font-semibold ${
                                  isCancelled ? 'line-through text-rose-500' : 'text-[var(--color-2-mood)]'
                                }`}
                              >
                                {ev.title}
                              </span>
                              {canManage && (
                                <Edit3 className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] shrink-0" />
                              )}
                            </div>

                            <div className="mt-0.5 flex items-center justify-between text-[10px]">
                              <span className={isCancelled ? 'text-rose-500 font-medium' : 'text-[var(--text-muted)]'}>
                                {isCancelled ? 'Cancelled' : `${ev.planning_progress || 0}% ready`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MOBILE AGENDA LIST FOR SELECTED DAY / CURRENT MONTH */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {mobileShowAllMonth
                  ? `${monthLabel} Events (${monthEvents.length})`
                  : `Selected Day (${selectedDayKey})`}
              </h3>
              {!mobileShowAllMonth && (
                <button
                  type="button"
                  onClick={() => setMobileShowAllMonth(true)}
                  className="text-xs font-semibold text-[#C01E30] hover:underline cursor-pointer"
                >
                  Show all month ({monthEvents.length})
                </button>
              )}
            </div>

            {mobileDisplayedEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                {mobileShowAllMonth
                  ? `No scheduled events in ${monthLabel}.`
                  : 'No events on this date. Tap a date with colored dots or show all month.'}
              </div>
            ) : (
              <div className="space-y-3">{mobileDisplayedEvents.map(renderEventCard)}</div>
            )}
          </div>

          {/* Unscheduled / TBA Events Notice (so events without a date are still actionable) */}
          {unscheduledEvents.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-semibold text-[var(--text-muted)] px-1">
                Unscheduled / Date TBA ({unscheduledEvents.length})
              </h3>
              <div className="space-y-3">{unscheduledEvents.map(renderEventCard)}</div>
            </div>
          )}
        </div>
      ) : (
        /* ════ PIPELINE AGENDA VIEW ════ */
        <div className="space-y-3">
          {filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] p-12 text-center">
              <CalendarIcon className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
              <h3 className="mt-3 text-sm font-semibold text-[var(--color-2-mood)]">No Events Found</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                Adjust filters or schedule upcoming summits, hackathons, and founder conclaves.
              </p>
            </div>
          ) : (
            filteredEvents.map(renderEventCard)
          )}
        </div>
      )}

      {/* ════ READ-ONLY EVENT PREVIEW MODAL (Non-managers clicking month chips) ════ */}
      {previewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] text-[#C01E30]">
                  {(STAGE_CONFIG[previewEvent.planning_stage || 'concept'] || STAGE_CONFIG.concept).label}
                </p>
                <h3 className="text-lg font-semibold text-[var(--color-2-mood)] mt-0.5">
                  {previewEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="text-[var(--text-muted)] hover:text-[var(--color-2-mood)] cursor-pointer p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#C01E30]" />
                <span>
                  {previewEvent.starts_at
                    ? new Date(previewEvent.starts_at).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Date TBA'}
                </span>
              </div>
              {previewEvent.venue && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#C01E30]" />
                  <span>{previewEvent.venue}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="rounded-lg border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-medium text-[var(--color-2-mood)] cursor-pointer"
              >
                Close
              </button>
              <Link
                href={`/workspace/events/${previewEvent.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E1625]"
              >
                <span>Open Event Workspace</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ════ SCHEDULE NEW EVENT MODAL ════ */}
      {isCreating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
              <h3 className="text-base sm:text-lg font-semibold text-[var(--color-2-mood)]">
                Schedule Upcoming Event
              </h3>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="text-[var(--text-muted)] hover:text-[var(--color-2-mood)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4 !max-w-none">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1">
                  Event Title <span className="text-[#C01E30]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. PitchBiz 6.0 Investor Conclave"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1">
                    Tentative Start Date
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1">
                    Auditorium / Venue
                  </label>
                  <input
                    type="text"
                    value={formVenue}
                    onChange={(e) => setFormVenue(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1">
                  Initial Stage
                </label>
                <select
                  value={formStage}
                  onChange={(e) => setFormStage(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
                >
                  <option value="concept">Concept &amp; Scoping</option>
                  <option value="speaker_curation">Speaker &amp; Jury Curation</option>
                  <option value="permissions_venue">Venue &amp; Institutional Approvals</option>
                  <option value="marketing_ready">Marketing &amp; Registrations Ready</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span className="text-[var(--color-2-mood)]">Initial Readiness</span>
                  <span className="font-mono text-[#C01E30]">{formProgress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={formProgress}
                  onChange={(e) => setFormProgress(Number(e.target.value))}
                  className="w-full accent-[#C01E30] cursor-pointer"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  disabled={busy}
                  className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold text-[var(--color-2-mood)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>Schedule Event</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════ UPDATE PROGRESS & CANCELLATION MODAL ════ */}
      {editingEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
              <div className="min-w-0 pr-2">
                <h3 className="text-base sm:text-lg font-semibold text-[var(--color-2-mood)]">
                  Update Planning Progress
                </h3>
                <p className="text-xs text-[var(--text-muted)] truncate">
                  {editingEvent.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="text-[var(--text-muted)] hover:text-[var(--color-2-mood)] cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="mt-5 space-y-4 !max-w-none">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1">
                  Planning Stage
                </label>
                <select
                  value={formStage}
                  onChange={(e) => setFormStage(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
                >
                  <option value="concept">Concept &amp; Scoping</option>
                  <option value="speaker_curation">Speaker &amp; Jury Curation</option>
                  <option value="permissions_venue">Venue &amp; Institutional Approvals</option>
                  <option value="marketing_ready">Marketing &amp; Registrations Ready</option>
                  <option value="live_ready">Live Production / Ongoing</option>
                  <option value="concluded">Concluded</option>
                  <option value="cancelled">Cancelled / Rescheduled</option>
                </select>
              </div>

              {formStage !== 'cancelled' ? (
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <span className="text-[var(--color-2-mood)]">Readiness Progress</span>
                    <span className="font-mono text-[#C01E30]">{formProgress}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={formProgress}
                    onChange={(e) => setFormProgress(Number(e.target.value))}
                    className="w-full accent-[#C01E30] cursor-pointer"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-2">
                  <label className="block text-xs font-bold text-rose-700 dark:text-rose-300">
                    Official Cancellation Reason <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Shown publicly on the event page. Delegates with reminders receive an alert.
                  </p>
                  <textarea
                    rows={3}
                    required
                    value={formCancelReason}
                    onChange={(e) => setFormCancelReason(e.target.value)}
                    placeholder="State transparent rationale (e.g. Rescheduled due to exam dates)…"
                    className="w-full rounded-lg border border-rose-500/30 bg-[var(--surface)] px-3 py-2 text-xs text-[var(--color-2-mood)] focus:border-rose-500 focus:outline-none resize-none"
                  />
                </div>
              )}

              <div className="pt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)]">
                <Link
                  href={`/workspace/events/${editingEvent.id}`}
                  className="text-xs font-semibold text-[#C01E30] hover:underline inline-flex items-center gap-1"
                >
                  <span>Open Event</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEvent(null)}
                    disabled={busy}
                    className="rounded-lg border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-semibold text-[var(--color-2-mood)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default EventCalendar;
