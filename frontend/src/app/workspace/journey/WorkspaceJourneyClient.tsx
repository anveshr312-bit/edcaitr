'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Award, Clock } from 'lucide-react';
import type {
  AcademicYearOption,
  MemberEventHistoryItem,
  PersonalJourneyMetrics,
} from '../../../lib/analytics/serverAnalytics';
import {
  AcademicYearSelector,
  WorkspaceNotificationPopover,
  WorkspacePillNav,
} from '../../../components/workspace/WorkspacePillNav';

function formatDate(iso: string | null) {
  if (!iso) return 'Date TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function WorkspaceJourneyClient({
  userId,
  academicYears,
  currentAcademicYearCode,
  initialJourney,
  initialEvents,
}: {
  userId: string;
  academicYears: AcademicYearOption[];
  currentAcademicYearCode: string;
  initialJourney: PersonalJourneyMetrics;
  initialEvents: MemberEventHistoryItem[];
}) {
  const [academicYear, setAcademicYear] = useState(initialJourney.academicYear);
  const [loading, setLoading] = useState(false);
  const [journey, setJourney] = useState(initialJourney);
  const [events, setEvents] = useState(initialEvents);
  const [filter, setFilter] = useState<'all' | 'organizing' | 'attending'>('all');

  const handleAyChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setLoading(true);
    try {
      const qs = `?academicYear=${encodeURIComponent(nextAy)}`;
      const [meRes, evRes] = await Promise.all([
        fetch(`/api/analytics/me${qs}`),
        fetch(`/api/analytics/me/events${qs}`),
      ]);
      if (meRes.ok) {
        const j = await meRes.json();
        if (j.journey) setJourney(j.journey);
      }
      if (evRes.ok) {
        const e = await evRes.json();
        if (Array.isArray(e.events)) setEvents(e.events);
      }
    } finally {
      setLoading(false);
    }
  };

  const filtered = events.filter((ev) => {
    if (filter === 'all') return true;
    if (filter === 'organizing') return ev.involvementKind === 'organizing' || ev.involvementKind === 'both';
    return ev.involvementKind === 'attending' || ev.involvementKind === 'both';
  });

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#FAF7F2]">
      <div className="mx-auto w-full max-w-[1260px] px-3.5 py-4 sm:px-6 sm:py-6 space-y-5">
        <header className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-br from-[#FFFFFF] via-[#FBF8F3] to-[#F3EDE3] dark:from-[#1F1D1B] dark:via-[#1B1917] dark:to-[#171513] p-4 sm:p-6 shadow-[0_12px_36px_-14px_rgba(24,20,16,0.1)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link href="/workspace" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C51E2E] hover:underline mb-1">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Workspace Hub</span>
              </Link>
              <h1 className="m-0 font-display text-2xl font-bold tracking-[-0.025em]">My EDC Journey</h1>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Verified participation, leadership roles &amp; attendance history · {journey.academicYearLabel}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <AcademicYearSelector
                value={academicYear}
                onChange={handleAyChange}
                years={academicYears}
                currentCode={currentAcademicYearCode}
                loading={loading}
              />
              <WorkspaceNotificationPopover />
              <Link
                href={`/members/${userId}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] dark:bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] dark:text-[#1C1917]"
              >
                <span>Open Full Dossier</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div className="mt-5">
            <WorkspacePillNav />
          </div>
        </header>

        {/* Personal KPIs */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Events Attended', val: journey.eventsAttended === null ? 'Pending' : journey.eventsAttended },
            { label: 'Events Led', val: journey.eventsLed, accent: true },
            { label: 'SPOC Assignments', val: journey.spocAssignments },
            { label: 'Tasks Approved', val: journey.tasksCompleted },
            { label: 'Squads Joined', val: journey.squadsJoined },
            { label: 'Certificates', val: journey.certificatesEarned },
            { label: 'Attendance Rate', val: journey.attendanceRatePct === null ? 'Not recorded' : `${journey.attendanceRatePct}%` },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-3.5">
              <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">{m.label}</div>
              <div className={`mt-1.5 font-display text-xl font-bold tabular-nums ${m.accent ? 'text-[#C51E2E]' : ''}`}>
                {m.val}
              </div>
            </div>
          ))}
        </section>

        {/* Full Event History */}
        <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <h2 className="m-0 font-display text-lg font-bold">Complete Event History</h2>
            <div className="inline-flex rounded-full bg-[#F5F0E8] dark:bg-[#262320] p-1 self-start">
              {(['all', 'organizing', 'attending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    filter === tab
                      ? 'bg-[#1C1917] text-[#FAF7F2] dark:bg-[#FAF7F2] dark:text-[#1C1917]'
                      : 'text-[#5C544B] dark:text-[#B5ACA3]'
                  }`}
                >
                  {tab === 'all' ? `All (${events.length})` : tab}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.1] p-6 text-center text-xs text-[#787067]">
              No event history entries in this academic year window.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((ev) => (
                <article
                  key={ev.eventId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF7F2]/75 dark:bg-[#161513] p-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#C51E2E]">
                        {ev.involvementKind === 'both'
                          ? 'Organizing & Attending'
                          : ev.involvementKind === 'organizing'
                            ? 'Organizing'
                            : 'Attending'}
                      </span>
                      <span className="text-[11px] text-[#787067] dark:text-[#9D948B]">
                        {formatDate(ev.startsAt)} {ev.venue ? `· ${ev.venue}` : ''}
                      </span>
                      {ev.hadRemovedAssignment && (
                        <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          Historical Assignment Preserved
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/workspace/events/${ev.eventId}`}
                      className="block font-display text-base font-bold hover:text-[#C51E2E]"
                    >
                      {ev.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {ev.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-md bg-white dark:bg-[#24211E] border border-black/[0.06] dark:border-white/[0.08] px-2 py-0.5 text-[11px] font-medium"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 shrink-0 text-xs">
                    <span className="rounded-full bg-white dark:bg-[#24211E] border border-black/[0.08] dark:border-white/[0.1] px-2.5 py-1 text-[11px] font-semibold capitalize">
                      Attendance: {ev.attendanceStatus.replace('_', ' ')}
                    </span>
                    {ev.checkedInAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#787067]">
                        <Clock className="h-3 w-3" />
                        {formatDate(ev.checkedInAt)}
                      </span>
                    )}
                    {ev.tasksAssigned > 0 && (
                      <span className="text-[11px] text-[#5C544B] dark:text-[#B5ACA3]">
                        Tasks: {ev.tasksApproved}/{ev.tasksAssigned} approved
                      </span>
                    )}
                    {ev.certificate && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <Award className="h-3.5 w-3.5" />
                        {ev.certificate.title}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
