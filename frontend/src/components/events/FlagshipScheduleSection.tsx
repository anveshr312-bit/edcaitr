'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, MapPin, ArrowRight } from 'lucide-react';
import type { PublicEvent } from '../../lib/events/events';
import { eventAvailability } from '../../lib/events/lifecycle';

interface FlagshipScheduleSectionProps {
  subEvents: PublicEvent[];
  hasConfirmedParentReg: boolean;
}

function formatTimeRange(startsAt: string | null, endsAt: string | null): string {
  if (!startsAt) return 'Time TBA';
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return 'Time TBA';

  const startStr = start.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });

  if (!endsAt) return startStr;
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return startStr;

  const endStr = end.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  return `${startStr} – ${endStr}`;
}

export function FlagshipScheduleSection({
  subEvents,
  hasConfirmedParentReg,
}: FlagshipScheduleSectionProps) {
  const days = useMemo(() => {
    const set = new Set<number>();
    for (const ev of subEvents) {
      if (typeof ev.day_number === 'number' && ev.day_number > 0) {
        set.add(ev.day_number);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [subEvents]);

  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');

  const filteredEvents = useMemo(() => {
    if (selectedDay === 'all') return subEvents;
    return subEvents.filter((ev) => ev.day_number === selectedDay);
  }, [subEvents, selectedDay]);

  if (subEvents.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="mb-4">
        <div className="flex items-center gap-2.5 mb-1.5">
          <span className="w-1.5 h-4 rounded-full bg-[#C01E30]" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Multi-Day Schedule
          </h2>
        </div>
        <p className="text-xs text-muted-foreground ml-4">
          Explore individual sessions, competitions, and tracks across the flagship event.
        </p>
      </div>

      {days.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDay('all')}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border ${
              selectedDay === 'all'
                ? 'bg-[#C01E30] text-white border-[#C01E30]'
                : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
            }`}
          >
            All Days
          </button>
          {days.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border ${
                selectedDay === day
                  ? 'bg-[#C01E30] text-white border-[#C01E30]'
                  : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              Day {day}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEvents.map((sub) => {
          const { lifecycle } = eventAvailability(sub);
          const isIncluded =
            sub.access_mode === 'included_in_parent' && hasConfirmedParentReg;

          return (
            <article
              key={sub.id}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4 transition-all hover:border-[var(--border-strong)]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  {typeof sub.day_number === 'number' && sub.day_number > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87]">
                      <Calendar className="h-3 w-3" />
                      Day {sub.day_number}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-muted)] border border-[var(--border-hairline)]">
                    {lifecycle}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--color-2-mood)] leading-snug">
                  {sub.title}
                </h3>

                {sub.summary && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {sub.summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#C01E30]" />
                    {formatTimeRange(sub.starts_at, sub.ends_at)}
                  </span>
                  {sub.venue && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C01E30]" />
                      {sub.venue}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)]">
                {isIncluded ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Included in Your Pass
                  </span>
                ) : (
                  <Link
                    href={`/events/${sub.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C01E30] hover:underline"
                  >
                    <span>View Details &amp; Register</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
