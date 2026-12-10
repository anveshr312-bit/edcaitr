'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  X,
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
  parent_event_id?: string | null;
  event_kind?: 'standalone' | 'flagship' | 'sub_event';
  day_number?: number | null;
  access_mode?: 'included_in_parent' | 'separate_registration';
}

interface Props {
  userRole: string;
  userDomain: string | null;
}

const STAGE_CONFIG: Record<
  string,
  { label: string; shortLabel: string; dotColor: string; badgeClass: string }
> = {
  concept: {
    label: 'Concept & Scoping',
    shortLabel: 'Concept',
    dotColor: '#A1A1AA',
    badgeClass: 'bg-[#EAE7E0] dark:bg-[#2C2A27] text-[#4C4943] dark:text-[#D5D1C9]',
  },
  speaker_curation: {
    label: 'Speaker & Jury Curation',
    shortLabel: 'Speakers',
    dotColor: '#38BDF8',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  permissions_venue: {
    label: 'Venue & Approvals',
    shortLabel: 'Approvals',
    dotColor: '#F59E0B',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  marketing_ready: {
    label: 'Marketing & Regs Ready',
    shortLabel: 'Marketing',
    dotColor: '#10B981',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  live_ready: {
    label: 'Live Production',
    shortLabel: 'Live',
    dotColor: '#C51E2E',
    badgeClass: 'bg-[#C51E2E]/12 text-[#C51E2E]',
  },
  concluded: {
    label: 'Concluded',
    shortLabel: 'Concluded',
    dotColor: '#71717A',
    badgeClass: 'bg-[#EAE7E0] dark:bg-[#2C2A27] text-[#777570]',
  },
  cancelled: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    dotColor: '#E11D48',
    badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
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
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toDateKey(new Date()));
  const [mobileCalendarExpanded, setMobileCalendarExpanded] = useState(false);
  const [agendaScope, setAgendaScope] = useState<'all' | 'month' | 'day'>('all');
  const [showFiltersMenu, setShowFiltersMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [showSubEvents, setShowSubEvents] = useState<boolean>(true);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);

  // Modal / Quick Preview state
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [previewEvent, setPreviewEvent] = useState<CalendarEvent | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [schemaFallback, setSchemaFallback] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formVenue, setFormVenue] = useState('Acropolis Main Auditorium, Indore');
  const [formStage, setFormStage] = useState('concept');
  const [formProgress, setFormProgress] = useState(15);
  const [formCancelReason, setFormCancelReason] = useState('');
  const [formKind, setFormKind] = useState<'standalone' | 'flagship' | 'sub_event'>('standalone');
  const [formParentId, setFormParentId] = useState('');
  const [formDayNumber, setFormDayNumber] = useState<number>(1);

  const canManage =
    userRole === 'director' ||
    userRole === 'advisor' ||
    (userRole === 'core_team' && userDomain === 'programs_experiences');

  const fetchEvents = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch('/api/workspace/events/calendar', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFetchError(data?.error || `Failed to load calendar events (HTTP ${res.status}).`);
        return;
      }
      setEvents(data.events ?? []);
      setSchemaFallback(Boolean(data.schemaFallback));
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Network error loading calendar events.');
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
          ends_at: formEndDate ? new Date(formEndDate).toISOString() : null,
          venue: formVenue.trim(),
          planning_stage: formStage,
          planning_progress: formProgress,
          event_kind: formKind,
          parent_event_id: formKind === 'sub_event' && formParentId ? formParentId : null,
          day_number: formKind === 'sub_event' ? formDayNumber : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to schedule event.');

      setActionMsg({ text: 'Upcoming event added to calendar.' });
      setIsCreating(false);
      setFormTitle('');
      setFormDate('');
      setFormEndDate('');
      setFormKind('standalone');
      setFormParentId('');
      setFormDayNumber(1);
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
    setFocusedEventId(ev.id);
    if (canManage) openEditModal(ev);
    else setPreviewEvent(ev);
  };

  const flagshipEvents = useMemo(
    () => events.filter((e) => e.event_kind === 'flagship'),
    [events]
  );

  const parentTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of events) map.set(e.id, e.title);
    return map;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (!showSubEvents && ev.event_kind === 'sub_event') return false;
      const st = ev.planning_stage || 'concept';
      const isCancelled = ev.status === 'cancelled' || st === 'cancelled';
      const matchesStage =
        stageFilter === 'all' ||
        (stageFilter === 'cancelled' ? isCancelled : !isCancelled && st === stageFilter);
      const parentTitle = ev.parent_event_id ? parentTitleMap.get(ev.parent_event_id) ?? '' : '';
      const matchesQuery =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        parentTitle.toLowerCase().includes(q) ||
        (ev.venue ?? '').toLowerCase().includes(q);
      return matchesStage && matchesQuery;
    });
  }, [events, searchQuery, stageFilter, showSubEvents, parentTitleMap]);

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
    return { total: events.length, liveCount, prepCount };
  }, [events]);

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const jumpToday = () => {
    const now = new Date();
    setCurrentMonth(now);
    setSelectedDayKey(toDateKey(now));
    setAgendaScope('day');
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
        const startKey = toDateKey(new Date(e.starts_at));
        const endKey = e.ends_at ? toDateKey(new Date(e.ends_at)) : startKey;
        return dayKey >= startKey && dayKey <= (endKey >= startKey ? endKey : startKey);
      });
      days.push({ day: d, date: dayDate, key: dayKey, events: dayEvents });
    }
    return days;
  }, [currentMonth, filteredEvents]);

  // 7-day strip anchored around selectedDayKey (Reference 3 left state!)
  const weekDays = useMemo(() => {
    const anchor = parseDateKey(selectedDayKey);
    const startOfWeek = new Date(anchor);
    startOfWeek.setDate(anchor.getDate() - anchor.getDay());
    const letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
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
        letter: letters[d.getDay()],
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

  const visibleAgendaEvents =
    agendaScope === 'day'
      ? selectedDayEvents
      : agendaScope === 'month'
        ? monthEvents
        : filteredEvents;

  // Pick highlighted item index (matching Reference 3's vertical dark pill row #2 or focused/live event)
  const highlightedEventId = useMemo(() => {
    if (focusedEventId && visibleAgendaEvents.some((e) => e.id === focusedEventId)) {
      return focusedEventId;
    }
    const ongoing = visibleAgendaEvents.find(
      (e) => e.status === 'ongoing' || e.planning_stage === 'live_ready'
    );
    if (ongoing) return ongoing.id;
    return visibleAgendaEvents[0]?.id ?? null;
  }, [focusedEventId, visibleAgendaEvents]);

  const selectedDayLabel = useMemo(() => {
    const d = parseDateKey(selectedDayKey);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' });
  }, [selectedDayKey]);

  const monthHeading = currentMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shortMonthOnly = currentMonth.toLocaleDateString('en-IN', { month: 'long' });

  const renderNumberedRow = (ev: CalendarEvent, idx: number) => {
    const stage = ev.planning_stage || 'concept';
    const stageMeta = STAGE_CONFIG[stage] || STAGE_CONFIG.concept;
    const isHighlighted = ev.id === highlightedEventId;
    const timeLabel = ev.starts_at
      ? new Date(ev.starts_at).toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata',
        })
      : 'TBA';
    const dateLabel = ev.starts_at
      ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          timeZone: 'Asia/Kolkata',
        })
      : 'Date TBA';

    return (
      <div
        key={ev.id}
        onClick={() => handleEventClick(ev)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleEventClick(ev);
          }
        }}
        className={`group flex items-center justify-between gap-3 rounded-[18px] px-3 py-3 sm:px-4 sm:py-3.5 transition-all cursor-pointer ${
          isHighlighted
            ? 'bg-white dark:bg-[#272522] shadow-[0_14px_30px_-14px_rgba(20,20,20,0.16)] scale-[1.01]'
            : 'bg-transparent hover:bg-[#F4F3EF]/85 dark:hover:bg-[#242320]'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Reference 3 Numbered Vertical Stadium Pill vs Soft Circle */}
          <span
            className={`shrink-0 inline-flex items-center justify-center font-display text-xs font-medium tabular-nums transition-all ${
              isHighlighted
                ? 'w-8 py-2.5 rounded-full bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                : 'h-8 w-8 rounded-full bg-[#EAE7E0] dark:bg-[#2B2926] text-[#4C4943] dark:text-[#D5D1C9]'
            }`}
          >
            {idx + 1}
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-[14px] sm:text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                {ev.title}
              </span>
              {ev.status === 'draft' && (
                <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-700 dark:text-amber-300 shrink-0">
                  Draft
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#777570] dark:text-[#A39E96]">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: stageMeta.dotColor }}
              />
              <span>{stageMeta.shortLabel}</span>
              <span>·</span>
              <span className="truncate max-w-[180px] sm:max-w-[260px]">
                {ev.venue || 'Venue TBA'}
              </span>
              {agendaScope !== 'day' && (
                <>
                  <span>·</span>
                  <span className="font-medium text-[#202020] dark:text-[#F4F3EF]">{dateLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right">
            <div className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
              {timeLabel}
            </div>
            <div className="mt-0.5 text-[10px] text-[#777570] dark:text-[#A39E96] tabular-nums">
              {ev.planning_progress ?? 0}% ready
            </div>
          </div>
          <Link
            href={`/workspace/events/${ev.id}`}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Manage ${ev.title}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAE7E0] dark:bg-[#2B2926] text-[#202020] dark:text-[#F4F3EF] hover:bg-[#C51E2E] hover:text-white transition-colors no-underline"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {actionMsg && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-[16px] px-4 py-2.5 text-xs font-medium ${
            actionMsg.isError
              ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span>{actionMsg.text}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="m-0 border-0 bg-transparent p-0 text-current cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {fetchError && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-[16px] border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          <span>Calendar sync warning: {fetchError}</span>
          <button
            type="button"
            onClick={() => void fetchEvents()}
            className="m-0 border-0 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      {schemaFallback && !fetchError && (
        <div className="mb-4 rounded-[16px] border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          Showing base events (some optional planning/flagship columns are not yet migrated in this database).
        </div>
      )}

      {/* ════ MOBILE EXPERIENCE (REFERENCE 3: Dark Top Calendar + Overlapping Light Sheet) ════ */}
      <div className="lg:hidden">
        {/* Dark Upper Sheet */}
        <section className="rounded-t-[26px] rounded-b-[20px] bg-[#181818] text-[#FCFBF8] p-4 pb-8 shadow-[0_20px_42px_-16px_rgba(0,0,0,0.4)]">
          {/* Header Row: Month + Nav + '+' */}
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <h1 className="m-0 font-display text-[24px] font-medium tracking-[-0.025em] text-[#FCFBF8]">
                {shortMonthOnly}
              </h1>
              <span className="text-xs font-normal text-white/45 tabular-nums">
                {currentMonth.getFullYear()}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] p-0 text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] p-0 text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => openCreateModalForDay()}
                  aria-label="Schedule Event"
                  className="m-0 border-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.12] hover:bg-[#C51E2E] p-0 text-white cursor-pointer transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={jumpToday}
                  className="m-0 border-0 rounded-full bg-white/[0.1] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Mobile Reference 3: Toggleable 7-day Stadium Strip vs Full Month Grid */}
          {!mobileCalendarExpanded ? (
            <div style={SEVEN_COL_GRID} className="gap-1 py-1">
              {weekDays.map((wd) => {
                const isSelected = wd.key === selectedDayKey;
                const hasEvents = wd.events.length > 0;
                return (
                  <button
                    key={wd.key}
                    type="button"
                    onClick={() => {
                      setSelectedDayKey(wd.key);
                      setAgendaScope('day');
                    }}
                    className={`m-0 border-0 flex flex-col items-center justify-center gap-2 rounded-full py-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#C51E2E] text-white shadow-[0_8px_18px_-4px_rgba(197,30,46,0.6)]'
                        : 'bg-transparent text-white/85 hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className={`text-[10px] font-medium ${isSelected ? 'text-white/90' : 'text-white/40'}`}>
                      {wd.letter}
                    </span>
                    <span className="font-display text-sm font-medium tabular-nums">
                      {wd.day}
                    </span>
                    <span
                      className={`h-1 w-1 rounded-full ${
                        hasEvents
                          ? isSelected
                            ? 'bg-white'
                            : 'bg-[#C51E2E]'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <div style={SEVEN_COL_GRID} className="text-center text-[10px] font-medium text-white/40 mb-2">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                  <span key={`${d}-${idx}`}>{d}</span>
                ))}
              </div>
              <div style={SEVEN_COL_GRID} className="gap-y-1.5 text-center">
                {monthData.map((cell, idx) => {
                  if (!cell) return <div key={`m-empty-${idx}`} />;
                  const isSelected = cell.key === selectedDayKey;
                  const hasEvents = cell.events.length > 0;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => {
                        setSelectedDayKey(cell.key);
                        setAgendaScope('day');
                      }}
                      className="m-0 border-0 bg-transparent p-0 flex flex-col items-center justify-center gap-1 py-1 cursor-pointer"
                    >
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-[12px] font-display text-xs font-medium tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-[#C51E2E] text-white shadow-[0_6px_14px_-4px_rgba(197,30,46,0.65)]'
                            : 'text-white/85 hover:bg-white/10'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <span
                        className={`h-1 w-1 rounded-full ${
                          hasEvents
                            ? isSelected
                              ? 'bg-white'
                              : 'bg-white/65'
                            : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reference 3 Pill Handle to expand/collapse Week ↔ Month */}
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setMobileCalendarExpanded((v) => !v)}
              aria-label={mobileCalendarExpanded ? 'Collapse to week strip' : 'Expand full month'}
              className="m-0 border-0 inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] px-3 py-1 text-[10px] font-medium text-white/70 cursor-pointer"
            >
              <span className="h-1 w-5 rounded-full bg-white/45" />
              {mobileCalendarExpanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
        </section>

        {/* Overlapping Light Agenda Sheet */}
        <section className="relative z-10 -mt-5 rounded-[26px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 shadow-[0_-12px_32px_-12px_rgba(0,0,0,0.22)] border border-black/[0.04] dark:border-white/[0.06]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <div>
              <h2 className="m-0 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                {agendaScope === 'day'
                  ? selectedDayLabel
                  : agendaScope === 'month'
                    ? `${shortMonthOnly} Schedule`
                    : 'All Scheduled Events'}
              </h2>
              <p className="m-0 text-[11px] text-[#777570] dark:text-[#A39E96]">
                {visibleAgendaEvents.length} item(s) synced with Events Desk
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] p-0.5">
                <button
                  type="button"
                  onClick={() => setAgendaScope('all')}
                  className={`m-0 border-0 rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    agendaScope === 'all'
                      ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-transparent text-[#777570]'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setAgendaScope('day')}
                  className={`m-0 border-0 rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    agendaScope === 'day'
                      ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-transparent text-[#777570]'
                  }`}
                >
                  Day
                </button>
                <button
                  type="button"
                  onClick={() => setAgendaScope('month')}
                  className={`m-0 border-0 rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    agendaScope === 'month'
                      ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-transparent text-[#777570]'
                  }`}
                >
                  Month
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowFiltersMenu((v) => !v)}
                aria-label="Toggle stage filters"
                className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] p-0 text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showFiltersMenu && (
            <div className="mt-3 space-y-2 rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#777570]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events or venues…"
                  className="w-full rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#22201E] pl-8 pr-3 py-1.5 text-xs focus:border-[#C51E2E] focus:outline-none"
                />
              </div>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="w-full rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#22201E] px-3 py-1.5 text-xs focus:outline-none"
              >
                <option value="all">All Pipeline Stages</option>
                <option value="concept">Concept &amp; Scoping</option>
                <option value="speaker_curation">Speaker &amp; Jury Curation</option>
                <option value="permissions_venue">Venue &amp; Approvals</option>
                <option value="marketing_ready">Marketing Ready</option>
                <option value="live_ready">Live Production</option>
                <option value="concluded">Concluded</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <label className="flex items-center gap-2 px-1 text-xs text-[#4C4943] dark:text-[#D5D1C9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSubEvents}
                  onChange={(e) => setShowSubEvents(e.target.checked)}
                  className="accent-[#C51E2E]"
                />
                <span>Show Sub-Events</span>
              </label>
            </div>
          )}

          <div className="mt-3 space-y-1.5">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#777570]">
                <Loader2 className="h-4 w-4 animate-spin text-[#C51E2E]" />
                <span>Loading schedule…</span>
              </div>
            ) : visibleAgendaEvents.length === 0 ? (
              <div className="rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-6 text-center space-y-2">
                <p className="m-0 text-xs text-[#777570] dark:text-[#A39E96]">
                  No events scheduled for {agendaScope === 'day' ? selectedDayLabel : monthHeading}.
                </p>
                {agendaScope === 'day' && monthEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAgendaScope('month')}
                    className="border-0 rounded-full bg-[#242424] px-3.5 py-1.5 text-[11px] font-medium text-white cursor-pointer"
                  >
                    View all {monthEvents.length} in {shortMonthOnly}
                  </button>
                )}
              </div>
            ) : (
              visibleAgendaEvents.map((ev, idx) => renderNumberedRow(ev, idx))
            )}
          </div>

          {unscheduledEvents.length > 0 && (
            <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
              <div className="text-[11px] font-medium text-[#777570] dark:text-[#A39E96] mb-2">
                Unscheduled / Date TBA ({unscheduledEvents.length})
              </div>
              <div className="space-y-1.5">
                {unscheduledEvents.map((ev, idx) => renderNumberedRow(ev, idx))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ════ DESKTOP EXPERIENCE (12-COL SPLIT MATCHING REFERENCE 3 + CREXTIO BENTO) ════ */}
      <div className="hidden lg:block space-y-5">
        {/* Top Open Typography Summary */}
        <section className="flex items-end justify-between gap-6 pt-1">
          <div>
            <h1 className="m-0 font-display text-[34px] font-medium leading-[1.1] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
              Master Calendar &amp; Pipeline
            </h1>
            <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
              Track production milestones, tentative dates, and scheduled live execution
            </p>
          </div>

          <div className="flex items-end gap-9">
            <div>
              <div className="font-display text-[36px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#C51E2E]">
                {stats.liveCount}
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">Live / Ready</div>
            </div>
            <div>
              <div className="font-display text-[36px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                {stats.prepCount}
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">In Preparation</div>
            </div>
            <div>
              <div className="font-display text-[36px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                {stats.total}
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">Total Events</div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Left 5 Cols: Reference-3 Dark Month Picker */}
          <aside className="col-span-5 rounded-[24px] bg-[#181818] text-[#FCFBF8] p-6 shadow-[0_20px_44px_-18px_rgba(20,20,20,0.45)] space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="m-0 font-display text-[24px] font-medium tracking-[-0.025em] text-[#FCFBF8]">
                  {monthHeading}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] p-0 text-white/80 hover:bg-white/15 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={jumpToday}
                  className="m-0 border-0 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white/85 hover:bg-white/15 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] p-0 text-white/80 hover:bg-white/15 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openCreateModalForDay()}
                    title="Schedule New Event"
                    className="m-0 border-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C51E2E] p-0 text-white hover:bg-[#A61725] cursor-pointer ml-1"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Dark Month Grid (Reference 3 Right) */}
            <div>
              <div style={SEVEN_COL_GRID} className="text-center text-[11px] font-medium text-white/40 mb-3">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div style={SEVEN_COL_GRID} className="gap-y-2 text-center">
                {monthData.map((cell, idx) => {
                  if (!cell) return <div key={`d-empty-${idx}`} />;
                  const isSelected = cell.key === selectedDayKey;
                  const isToday = cell.key === toDateKey(new Date());
                  const hasEvents = cell.events.length > 0;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => {
                        setSelectedDayKey(cell.key);
                        setAgendaScope('day');
                      }}
                      className="m-0 border-0 bg-transparent p-0 flex flex-col items-center justify-center gap-1 py-1 cursor-pointer group"
                    >
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-[13px] font-display text-[13px] font-medium tabular-nums transition-all ${
                          isSelected
                            ? 'bg-[#C51E2E] text-white shadow-[0_8px_18px_-4px_rgba(197,30,46,0.65)]'
                            : isToday
                              ? 'bg-white/15 text-white ring-1 ring-white/30'
                              : 'text-white/85 group-hover:bg-white/10'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <span
                        className={`h-1 w-1 rounded-full ${
                          hasEvents
                            ? isSelected
                              ? 'bg-white'
                              : 'bg-[#C51E2E]'
                            : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unscheduled Pipeline Bucket inside Dark Sheet */}
            {unscheduledEvents.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs text-white/60">
                  <span>Unscheduled / Date TBA</span>
                  <span className="tabular-nums">{unscheduledEvents.length}</span>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {unscheduledEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleEventClick(ev)}
                      className="m-0 border-0 flex w-full items-center justify-between gap-2 rounded-[12px] bg-white/[0.06] hover:bg-white/[0.12] px-3 py-2 text-left text-xs text-white/90 cursor-pointer transition-colors"
                    >
                      <span className="truncate font-medium">{ev.title}</span>
                      <span className="text-[10px] text-white/50 shrink-0 tabular-nums">
                        {ev.planning_progress ?? 0}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Right 7 Cols: Light Numbered Agenda & Pipeline Controls */}
          <section className="col-span-7 rounded-[24px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
              <div>
                <h2 className="m-0 font-display text-[19px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                  {agendaScope === 'day'
                    ? `Agenda · ${selectedDayLabel}`
                    : agendaScope === 'month'
                      ? `${shortMonthOnly} Schedule`
                      : 'All Scheduled Events'}
                </h2>
                <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                  Auto-synced with Events Desk · Click any event to inspect or update readiness
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] p-1">
                  <button
                    type="button"
                    onClick={() => setAgendaScope('all')}
                    className={`m-0 border-0 rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      agendaScope === 'all'
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-transparent text-[#777570]'
                    }`}
                  >
                    All ({filteredEvents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgendaScope('month')}
                    className={`m-0 border-0 rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      agendaScope === 'month'
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-transparent text-[#777570]'
                    }`}
                  >
                    Month ({monthEvents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgendaScope('day')}
                    className={`m-0 border-0 rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      agendaScope === 'day'
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-transparent text-[#777570]'
                    }`}
                  >
                    Day ({selectedDayEvents.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Search & Stage Filters Strip */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#777570]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter schedule by title or venue…"
                  className="w-full rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] pl-8 pr-3.5 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                />
              </div>

              <div className="relative">
                <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#777570]" />
                <select
                  aria-label="Filter by planning stage"
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] pl-8 pr-6 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none cursor-pointer"
                >
                  <option value="all">All Stages</option>
                  <option value="concept">Concept &amp; Scoping</option>
                  <option value="speaker_curation">Speaker &amp; Jury Curation</option>
                  <option value="permissions_venue">Venue &amp; Approvals</option>
                  <option value="marketing_ready">Marketing Ready</option>
                  <option value="live_ready">Live Production</option>
                  <option value="concluded">Concluded</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Numbered Timeline Rows */}
            <div className="space-y-1.5">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#777570]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#C51E2E]" />
                  <span>Loading workspace calendar…</span>
                </div>
              ) : visibleAgendaEvents.length === 0 ? (
                <div className="rounded-[18px] bg-[#F4F3EF] dark:bg-[#171614] p-10 text-center space-y-3">
                  <CalendarIcon className="h-6 w-6 mx-auto text-[#777570] opacity-60" />
                  <p className="m-0 text-xs text-[#777570] dark:text-[#A39E96]">
                    No events on {agendaScope === 'day' ? selectedDayLabel : monthHeading}.
                  </p>
                  <div className="flex justify-center gap-2">
                    {agendaScope === 'day' && monthEvents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAgendaScope('month')}
                        className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
                      >
                        Show Full Month
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openCreateModalForDay(selectedDayKey)}
                        className="m-0 border-0 rounded-full bg-[#C51E2E] px-4 py-1.5 text-xs font-medium text-white cursor-pointer"
                      >
                        + Schedule Here
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                visibleAgendaEvents.map((ev, idx) => renderNumberedRow(ev, idx))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ════ READ-ONLY PREVIEW MODAL ════ */}
      {previewEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPreviewEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-[26px] sm:rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.08]"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2.5 py-0.5 text-[10px] font-medium uppercase">
                  {previewEvent.status}
                </span>
                <h3 className="mt-1.5 m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
                  {previewEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] h-8 w-8 inline-flex items-center justify-center p-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#777570] dark:text-[#A39E96]">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#C51E2E]" />
                <span>
                  {previewEvent.starts_at
                    ? new Date(previewEvent.starts_at).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Date TBA'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#C51E2E]" />
                <span>{previewEvent.venue || 'Venue TBA'}</span>
              </div>
              <div className="pt-2">
                <div className="flex justify-between text-[11px] mb-1">
                  <span>Planning Readiness</span>
                  <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {previewEvent.planning_progress ?? 0}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#C51E2E]"
                    style={{ width: `${previewEvent.planning_progress ?? 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Link
                href={`/workspace/events/${previewEvent.id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] px-4 py-2 text-xs font-medium text-white no-underline hover:bg-[#C51E2E]"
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
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setIsCreating(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <h3 className="m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
                Schedule Upcoming Event
              </h3>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] h-8 w-8 inline-flex items-center justify-center p-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                  Event Title <span className="text-[#C51E2E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. PitchBiz 6.0 Investor Conclave"
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2.5 text-sm focus:border-[#C51E2E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                    Event Type
                  </label>
                  <select
                    value={formKind}
                    onChange={(e) => setFormKind(e.target.value as 'standalone' | 'flagship' | 'sub_event')}
                    className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                  >
                    <option value="standalone">Standalone Event</option>
                    <option value="flagship">Multi-Day Flagship</option>
                    <option value="sub_event">Sub-Event</option>
                  </select>
                </div>
                {formKind === 'sub_event' && (
                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                      Parent Flagship &amp; Day #
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={formParentId}
                        onChange={(e) => setFormParentId(e.target.value)}
                        className="flex-1 rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                      >
                        <option value="">Select Flagship...</option>
                        {flagshipEvents.map((fe) => (
                          <option key={fe.id} value={fe.id}>{fe.title}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={formDayNumber}
                        onChange={(e) => setFormDayNumber(Number(e.target.value) || 1)}
                        className="w-16 rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-2.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                        title="Day Number"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                    {formKind === 'flagship' ? 'Start Date' : 'Tentative Date'}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                  />
                </div>
                {formKind === 'flagship' && (
                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                    Auditorium / Venue
                  </label>
                  <input
                    type="text"
                    value={formVenue}
                    onChange={(e) => setFormVenue(e.target.value)}
                    className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                  Initial Stage
                </label>
                <select
                  value={formStage}
                  onChange={(e) => setFormStage(e.target.value)}
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
                >
                  <option value="concept">Concept &amp; Scoping</option>
                  <option value="speaker_curation">Speaker &amp; Jury Curation</option>
                  <option value="permissions_venue">Venue &amp; Institutional Approvals</option>
                  <option value="marketing_ready">Marketing &amp; Registrations Ready</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium mb-1">
                  <span>Initial Readiness</span>
                  <span className="text-[#C51E2E] tabular-nums">{formProgress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={formProgress}
                  onChange={(e) => setFormProgress(Number(e.target.value))}
                  className="w-full accent-[#C51E2E] cursor-pointer"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  disabled={busy}
                  className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="m-0 border-0 inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>Schedule Event</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════ UPDATE PLANNING STAGE MODAL ════ */}
      {editingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setEditingEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.08]"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C51E2E]">
                  <Edit3 className="h-3 w-3" />
                  <span>Update Planning Stage</span>
                </div>
                <h3 className="mt-1 m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                  {editingEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] h-8 w-8 inline-flex items-center justify-center p-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                  Planning Stage
                </label>
                <select
                  value={formStage}
                  onChange={(e) => setFormStage(e.target.value)}
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm focus:border-[#C51E2E] focus:outline-none"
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
                  <div className="flex items-center justify-between text-xs font-medium mb-1">
                    <span>Readiness Progress</span>
                    <span className="text-[#C51E2E] tabular-nums">{formProgress}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={formProgress}
                    onChange={(e) => setFormProgress(Number(e.target.value))}
                    className="w-full accent-[#C51E2E] cursor-pointer"
                  />
                </div>
              ) : (
                <div className="rounded-[16px] bg-rose-500/10 p-4 space-y-2">
                  <label className="block text-xs font-semibold text-rose-700 dark:text-rose-300">
                    Official Cancellation Reason <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formCancelReason}
                    onChange={(e) => setFormCancelReason(e.target.value)}
                    placeholder="State transparent rationale…"
                    className="w-full rounded-[12px] border border-rose-500/25 bg-[#FCFBF8] dark:bg-[#161514] px-3 py-2 text-xs focus:border-rose-500 focus:outline-none resize-none"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-2">
                <Link
                  href={`/workspace/events/${editingEvent.id}`}
                  className="text-xs font-medium text-[#C51E2E] hover:underline inline-flex items-center gap-1 no-underline"
                >
                  <span>Open Event Workspace</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEvent(null)}
                    disabled={busy}
                    className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="m-0 border-0 inline-flex items-center gap-1.5 rounded-full bg-[#242424] hover:bg-[#C51E2E] px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>Save Progress</span>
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
