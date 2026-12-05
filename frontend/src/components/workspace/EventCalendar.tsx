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
  Filter,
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
  { label: string; shortLabel: string; badgeClass: string; tintClass: string; color: string }
> = {
  concept: {
    label: 'Concept & Scoping',
    shortLabel: 'Concept',
    badgeClass: 'border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-300',
    tintClass: 'border-zinc-500/20 bg-[var(--surface-subtle)]/70',
    color: '#71717A',
  },
  speaker_curation: {
    label: 'Speaker & Jury Curation',
    shortLabel: 'Speakers',
    badgeClass: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    tintClass: 'border-sky-500/25 bg-sky-500/[0.06]',
    color: '#0284C7',
  },
  permissions_venue: {
    label: 'Venue & Institutional Approvals',
    shortLabel: 'Approvals',
    badgeClass: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    tintClass: 'border-amber-500/25 bg-amber-500/[0.06]',
    color: '#D97706',
  },
  marketing_ready: {
    label: 'Marketing & Registrations Ready',
    shortLabel: 'Marketing',
    badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    tintClass: 'border-emerald-500/25 bg-emerald-500/[0.06]',
    color: '#059669',
  },
  live_ready: {
    label: 'Execution & Live Production',
    shortLabel: 'Live',
    badgeClass: 'border-[#C01E30]/25 bg-[#C01E30]/10 text-[#C01E30] dark:text-[#E67C87]',
    tintClass: 'border-[#C01E30]/25 bg-[#C01E30]/[0.05]',
    color: '#C01E30',
  },
  concluded: {
    label: 'Concluded & Archived',
    shortLabel: 'Concluded',
    badgeClass: 'border-zinc-500/20 bg-zinc-500/10 text-zinc-500',
    tintClass: 'border-[var(--border-hairline)] bg-[var(--surface)]',
    color: '#6B7280',
  },
  cancelled: {
    label: 'Cancelled / Rescheduled',
    shortLabel: 'Cancelled',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400',
    tintClass: 'border-rose-500/25 bg-rose-500/[0.05]',
    color: '#E11D48',
  },
};

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

const SEVEN_COL_GRID: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
};

export function EventCalendar({ userRole, userDomain }: Props) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toDateKey(new Date()));
  const [mobileScope, setMobileScope] = useState<'day' | 'month'>('month');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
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
      // Graceful fallback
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

      setActionMsg({ text: 'Upcoming event added to calendar.' });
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

      setActionMsg({ text: 'Planning status updated.' });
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

  const openCreateModalForDay = (dateKey?: string) => {
    setFormDate(dateKey || selectedDayKey || '');
    setIsCreating(true);
    setActionMsg(null);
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
    if (canManage) openEditModal(ev);
    else setPreviewEvent(ev);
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

  const nextPeriod = () => {
    if (viewMode === 'week') {
      const next = parseDateKey(selectedDayKey);
      next.setDate(next.getDate() + 7);
      setSelectedDayKey(toDateKey(next));
      setCurrentMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    } else {
      const next = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
      setCurrentMonth(next);
      setMobileScope('month');
    }
  };

  const prevPeriod = () => {
    if (viewMode === 'week') {
      const prev = parseDateKey(selectedDayKey);
      prev.setDate(prev.getDate() - 7);
      setSelectedDayKey(toDateKey(prev));
      setCurrentMonth(new Date(prev.getFullYear(), prev.getMonth(), 1));
    } else {
      const prev = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
      setCurrentMonth(prev);
      setMobileScope('month');
    }
  };

  const jumpToday = () => {
    const now = new Date();
    setCurrentMonth(now);
    setSelectedDayKey(toDateKey(now));
    setMobileScope('day');
  };

  // Month grid cells
  const monthData = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) days.push(null);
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

  // Current 7-day week strip centered around selectedDayKey
  const weekDays = useMemo(() => {
    const anchor = parseDateKey(selectedDayKey);
    const startOfWeek = new Date(anchor);
    startOfWeek.setDate(anchor.getDate() - anchor.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const key = toDateKey(d);
      const dayEvents = filteredEvents.filter(
        (e) => e.starts_at && toDateKey(new Date(e.starts_at)) === key
      );
      return {
        date: d,
        day: d.getDate(),
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
        key,
        events: dayEvents,
      };
    });
  }, [selectedDayKey, filteredEvents]);

  const monthEvents = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    return filteredEvents.filter((e) => {
      if (!e.starts_at) return false;
      const d = new Date(e.starts_at);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }, [currentMonth, filteredEvents]);

  const selectedDayEvents = useMemo(
    () =>
      filteredEvents.filter(
        (e) => e.starts_at && toDateKey(new Date(e.starts_at)) === selectedDayKey
      ),
    [filteredEvents, selectedDayKey]
  );

  const unscheduledEvents = useMemo(
    () => filteredEvents.filter((e) => !e.starts_at),
    [filteredEvents]
  );

  const displayedMobileEvents =
    viewMode === 'week'
      ? selectedDayEvents
      : mobileScope === 'day'
        ? selectedDayEvents
        : monthEvents;

  const selectedDayLabel = useMemo(() => {
    const d = parseDateKey(selectedDayKey);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'long' });
  }, [selectedDayKey]);

  const monthLabel = currentMonth.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  const renderCompactTaskCard = (ev: CalendarEvent, showTimeSlotColumn = false) => {
    const stage = ev.planning_stage || 'concept';
    const stageMeta = STAGE_CONFIG[stage] || STAGE_CONFIG.concept;
    const isCancelled = ev.status === 'cancelled' || stage === 'cancelled';
    const timeLabel = ev.starts_at
      ? new Date(ev.starts_at).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'TBA';
    const dateShort = ev.starts_at
      ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        })
      : 'Date TBA';

    const cardBody = (
      <article
        className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${stageMeta.tintClass} ${
          isCancelled ? 'opacity-85' : 'hover:border-[var(--border-strong)]'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${stageMeta.badgeClass}`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: stageMeta.color }}
                />
                {stageMeta.shortLabel}
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {dateShort}
              </span>
            </div>

            <h4
              className={`text-sm sm:text-base font-semibold leading-snug ${
                isCancelled ? 'line-through text-[var(--text-muted)]' : 'text-[var(--color-2-mood)]'
              }`}
            >
              {ev.title}
            </h4>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-[#C01E30]" />
                {timeLabel}
              </span>
              {ev.venue && (
                <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{ev.venue}</span>
                </span>
              )}
            </div>

            {isCancelled && ev.cancellation_reason && (
              <p className="text-[11px] text-rose-600 dark:text-rose-300 mt-1">
                Notice: {ev.cancellation_reason}
              </p>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            {!isCancelled && (
              <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[#C01E30] tabular-nums">
                {ev.planning_progress || 0}%
              </span>
            )}
            <div className="flex items-center gap-1">
              {canManage && (
                <button
                  type="button"
                  onClick={() => openEditModal(ev)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-0 text-[var(--text-secondary)] hover:text-[#C01E30] cursor-pointer"
                  aria-label="Edit readiness"
                  title="Update progress"
                >
                  <Sliders className="h-3.5 w-3.5" />
                </button>
              )}
              <Link
                href={`/workspace/events/${ev.id}`}
                className="flex h-7 items-center gap-1 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-2 text-[11px] font-semibold text-[var(--color-2-mood)] hover:border-[#C01E30]"
              >
                <span>Open</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        {!isCancelled && (
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]/80">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${ev.planning_progress || 0}%`,
                backgroundColor: stageMeta.color,
              }}
            />
          </div>
        )}
      </article>
    );

    if (!showTimeSlotColumn) return <div key={ev.id}>{cardBody}</div>;

    return (
      <div key={ev.id} className="flex items-stretch gap-3">
        <div className="w-12 shrink-0 pt-2 text-right">
          <div className="text-[11px] font-medium text-[var(--text-muted)] leading-tight tabular-nums">
            {timeLabel === 'TBA' ? 'All day' : timeLabel}
          </div>
        </div>
        <div className="flex-1 min-w-0 border-t border-dashed border-[var(--border-hairline)] pt-2">
          {cardBody}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Compact Header Strip — Above the fold! */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-semibold tracking-tight text-[var(--color-2-mood)] leading-tight m-0">
              Schedule &amp; Pipeline
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Filter Toggle on Mobile */}
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className={`sm:hidden relative flex h-8 w-8 items-center justify-center rounded-xl border p-0 cursor-pointer ${
                showMobileFilters || stageFilter !== 'all' || searchQuery
                  ? 'border-[#C01E30] bg-[#C01E30]/10 text-[#C01E30]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
              }`}
              aria-label="Filter schedule"
            >
              <Filter className="h-3.5 w-3.5" />
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => openCreateModalForDay()}
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-full sm:rounded-xl bg-[#C01E30] border-none px-2.5 sm:px-3.5 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
                aria-label="Schedule event"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Schedule Event</span>
              </button>
            )}
          </div>
        </div>

        {/* View Mode Pills (Month | Week | Agenda) + 4 Mini KPIs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1 text-[11px] sm:text-xs">
            {(
              [
                { id: 'month', label: 'Month', icon: LayoutGrid },
                { id: 'week', label: 'Week', icon: CalendarIcon },
                { id: 'agenda', label: `Agenda (${filteredEvents.length})`, icon: List },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border-none px-2.5 sm:px-3 py-1 font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--color-2-mood)] shadow-xs'
                      : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
                  }`}
                >
                  <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className="grid gap-1.5 text-center w-full sm:w-auto sm:min-w-[290px]"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}
          >
            <div className="rounded-lg bg-[var(--surface-subtle)] px-1.5 py-1">
              <div className="text-xs sm:text-sm font-bold text-[var(--color-2-mood)] tabular-nums">
                {stats.total}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Total</div>
            </div>
            <div className="rounded-lg bg-[var(--surface-subtle)] px-1.5 py-1">
              <div className="text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {stats.prepCount}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Prep</div>
            </div>
            <div className="rounded-lg bg-[var(--surface-subtle)] px-1.5 py-1">
              <div className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {stats.liveCount}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Live</div>
            </div>
            <div className="rounded-lg bg-[var(--surface-subtle)] px-1.5 py-1">
              <div className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {stats.cancelledCount}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Cancel</div>
            </div>
          </div>
        </div>

        {/* Search & Stage Filter Row (collapsible on mobile so calendar renders right at top!) */}
        <div
          className={`${showMobileFilters ? 'flex' : 'hidden sm:flex'} flex-col sm:flex-row sm:items-center gap-2 pt-1`}
        >
          <div className="relative sm:w-56 shrink-0">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event or venue…"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none"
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
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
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
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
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
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#C01E30]" />
          <p className="mt-2.5 text-xs text-[var(--text-muted)]">Loading schedule…</p>
        </div>
      ) : viewMode === 'month' ? (
        <div className="space-y-4">
          {/* CLEAN CALENDAR CARD */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden shadow-xs">
            {/* Month Toolbar (matches UI kit clean bar) */}
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-2-mood)] leading-tight">
                  {viewMode === 'month' ? selectedDayLabel : monthLabel}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">{monthLabel}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={prevPeriod}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={jumpToday}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={nextPeriod}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header — Explicit 7 columns immune to external CSS overrides */}
            <div
              style={SEVEN_COL_GRID}
              className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]/40 text-center text-[11px] font-medium text-[var(--text-muted)] py-2"
            >
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* MOBILE COMPACT PICKER GRID (md:hidden) — Borderless circle aesthetic like UI kit */}
            <div style={SEVEN_COL_GRID} className="md:hidden px-1 py-2 gap-y-1">
              {monthData.map((cell, idx) => {
                if (!cell) {
                  return <div key={`m-empty-${idx}`} className="h-10" />;
                }
                const isToday = cell.key === toDateKey(new Date());
                const isSelected = cell.key === selectedDayKey;
                return (
                  <button
                    key={`m-day-${cell.day}`}
                    type="button"
                    onClick={() => {
                      setSelectedDayKey(cell.key);
                      setMobileScope('day');
                    }}
                    className="h-10 flex flex-col items-center justify-center gap-0.5 rounded-xl border-none bg-transparent p-0 transition-colors cursor-pointer touch-manipulation"
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium tabular-nums transition-colors ${
                        isSelected
                          ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] font-bold shadow-xs'
                          : isToday
                            ? 'bg-[#C01E30]/12 text-[#C01E30] font-bold ring-1 ring-[#C01E30]/40'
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
                            className="h-1 w-1 rounded-full"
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
            <div
              style={SEVEN_COL_GRID}
              className="hidden md:grid auto-rows-fr divide-x divide-y divide-[var(--border-hairline)]"
            >
              {monthData.map((cell, idx) => {
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[108px] bg-[var(--surface-subtle)]/30 p-2 opacity-60"
                    />
                  );
                }

                const isToday = cell.key === toDateKey(new Date());
                return (
                  <div
                    key={`day-${cell.day}`}
                    className={`min-h-[108px] p-2 transition-colors hover:bg-[var(--surface-subtle)]/40 flex flex-col justify-between ${
                      isToday ? 'bg-[#C01E30]/[0.04]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          isToday ? 'bg-[#C01E30] text-white' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {cell.events.length > 0 && (
                        <span className="text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                          {cell.events.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 space-y-1 flex-1 overflow-y-auto max-h-[88px]">
                      {cell.events.map((ev) => {
                        const stage = ev.planning_stage || 'concept';
                        const stageMeta = STAGE_CONFIG[stage] || STAGE_CONFIG.concept;
                        const isCancelled = ev.status === 'cancelled' || stage === 'cancelled';

                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => handleEventClick(ev)}
                            className={`w-full group rounded-md border px-2 py-1 text-left transition-colors cursor-pointer ${
                              isCancelled
                                ? 'border-rose-500/25 bg-rose-500/10 opacity-75'
                                : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[#C01E30]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className="h-1.5 w-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: stageMeta.color }}
                                  aria-hidden="true"
                                />
                                <span
                                  className={`truncate text-[11px] font-semibold ${
                                    isCancelled ? 'line-through text-rose-500' : 'text-[var(--color-2-mood)]'
                                  }`}
                                >
                                  {ev.title}
                                </span>
                              </span>
                              {canManage && (
                                <Edit3 className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] shrink-0" />
                              )}
                            </div>
                            <span
                              className={`block text-[11px] ${
                                isCancelled ? 'text-rose-500 font-medium' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {isCancelled ? 'Cancelled' : `${ev.planning_progress || 0}% ready`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MOBILE AGENDA SECTION RIGHT BELOW PICKER (Matches UI Kit "Today's Tasks" drawer feel) */}
          <div className="md:hidden space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--color-2-mood)]">
                  {mobileScope === 'day' ? `${selectedDayLabel}` : `${monthLabel} Schedule`}
                </h3>
                <span className="rounded-full bg-[var(--surface-subtle)] border border-[var(--border-hairline)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                  {displayedMobileEvents.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileScope((s) => (s === 'day' ? 'month' : 'day'))}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[#C01E30] cursor-pointer"
                >
                  {mobileScope === 'day' ? `All Month (${monthEvents.length})` : 'Selected Day'}
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openCreateModalForDay(selectedDayKey)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C01E30] border-none p-0 text-white cursor-pointer"
                    aria-label="Add event on selected date"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {displayedMobileEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] p-5 text-center space-y-2">
                <p className="text-xs text-[var(--text-muted)]">
                  {mobileScope === 'day'
                    ? 'Nothing scheduled on this day. Tap another dotted date or view all month.'
                    : `No events dated in ${monthLabel}.`}
                </p>
                {mobileScope === 'day' && monthEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMobileScope('month')}
                    className="text-xs font-semibold text-[#C01E30] border-none bg-transparent cursor-pointer"
                  >
                    Show {monthEvents.length} event(s) this month →
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedMobileEvents.map((ev) => renderCompactTaskCard(ev, false))}
              </div>
            )}
          </div>

          {unscheduledEvents.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <h3 className="text-xs font-semibold text-[var(--text-muted)] px-1">
                Unscheduled / Date TBA ({unscheduledEvents.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {unscheduledEvents.map((ev) => renderCompactTaskCard(ev, false))}
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'week' ? (
        /* ════ WEEK STRIP + CHRONOLOGICAL TIMELINE VIEW (Matches Right Screen of UI Kit) ════ */
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">This week</p>
              <h2 className="text-base sm:text-lg font-bold text-[var(--color-2-mood)]">
                {selectedDayLabel}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevPeriod}
                aria-label="Previous week"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={jumpToday}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={nextPeriod}
                aria-label="Next week"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 7-Day Horizontal Strip */}
          <div
            style={SEVEN_COL_GRID}
            className="gap-1 border-b border-[var(--border-hairline)] pb-3 text-center"
          >
            {weekDays.map((wd) => {
              const isSelected = wd.key === selectedDayKey;
              return (
                <button
                  key={wd.key}
                  type="button"
                  onClick={() => setSelectedDayKey(wd.key)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-none py-2 px-1 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--surface-subtle)]'
                      : 'bg-transparent hover:bg-[var(--surface-subtle)]/50'
                  }`}
                >
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    {wd.weekday}
                  </span>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      isSelected
                        ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)]'
                        : 'text-[var(--color-2-mood)]'
                    }`}
                  >
                    {wd.day}
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      wd.events.length > 0 ? 'bg-[#C01E30]' : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Selected Day Chronological Cards */}
          {selectedDayEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-6 text-center space-y-2">
              <p className="text-xs text-[var(--text-muted)]">
                No events scheduled for {selectedDayLabel}.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openCreateModalForDay(selectedDayKey)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C01E30] border-none px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Schedule for this day</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {selectedDayEvents.map((ev) => renderCompactTaskCard(ev, true))}
            </div>
          )}
        </div>
      ) : (
        /* ════ AGENDA LIST VIEW ════ */
        <div className="space-y-2.5">
          {filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] p-10 text-center">
              <CalendarIcon className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
              <h3 className="mt-2.5 text-sm font-semibold text-[var(--color-2-mood)]">
                No Events Found
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                Adjust filters or schedule upcoming summits, hackathons, and conclaves.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredEvents.map((ev) => renderCompactTaskCard(ev, false))}
            </div>
          )}
        </div>
      )}

      {/* ════ READ-ONLY PREVIEW MODAL (Mobile bottom sheet / Desktop modal) ════ */}
      {previewEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPreviewEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex justify-center pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#C01E30]">
                  {(STAGE_CONFIG[previewEvent.planning_stage || 'concept'] || STAGE_CONFIG.concept).label}
                </p>
                <h3 className="text-lg font-semibold text-[var(--color-2-mood)] mt-0.5">
                  {previewEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-transparent p-0 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)] cursor-pointer shrink-0"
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
                <span>Open Event</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ════ SCHEDULE NEW EVENT MODAL (Mobile bottom sheet / Desktop modal) ════ */}
      {isCreating && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setIsCreating(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-7 shadow-xl"
          >
            <div className="flex justify-center pb-2 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base sm:text-lg font-semibold text-[var(--color-2-mood)]">
                Schedule Upcoming Event
              </h3>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-transparent p-0 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)] cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4 !max-w-none">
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
                  <span className="font-semibold text-[#C01E30] tabular-nums">{formProgress}%</span>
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

      {/* ════ UPDATE PROGRESS & CANCELLATION MODAL (Mobile bottom sheet) ════ */}
      {editingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setEditingEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-7 shadow-xl"
          >
            <div className="flex justify-center pb-2 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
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
                className="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-transparent p-0 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)] cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="mt-4 space-y-4 !max-w-none">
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
                    <span className="font-semibold text-[#C01E30] tabular-nums">{formProgress}%</span>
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
                    placeholder="State transparent rationale…"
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
