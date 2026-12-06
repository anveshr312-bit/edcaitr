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
  WorkspaceAmbientShell,
  WorkspaceTopBar,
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
  fullName,
  avatarUrl,
  academicYears,
  currentAcademicYearCode,
  initialJourney,
  initialEvents,
}: {
  userId: string;
  fullName?: string;
  avatarUrl?: string | null;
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

  const rate = journey.attendanceRatePct;

  return (
    <WorkspaceAmbientShell>
      <div className="mx-auto w-full max-w-[1380px] px-4 py-4 sm:px-7 sm:py-6 space-y-5">
        <WorkspaceTopBar
          userId={userId}
          fullName={fullName}
          avatarUrl={avatarUrl}
          academicYear={academicYear}
          onAcademicYearChange={handleAyChange}
          academicYears={academicYears}
          currentAcademicYearCode={currentAcademicYearCode}
          academicYearLoading={loading}
        />

        {/* Open Typography Header */}
        <section className="pt-1 pb-1">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF] no-underline mb-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Workspace Hub</span>
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.1] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
                  My EDC Journey
                </h1>
                <Link
                  href={`/members/${userId}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-3.5 py-1.5 text-xs font-medium text-[#FCFBF8] dark:text-[#202020] no-underline hover:opacity-90"
                >
                  <span>Full Dossier</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
                Verified participation, leadership assignments &amp; attendance log · {journey.academicYearLabel}
              </p>
            </div>

            {/* Open Hero Typography Stats */}
            <div className="flex flex-wrap items-end gap-8 sm:gap-11">
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#C51E2E]">
                  {journey.eventsLed}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Events Led
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {journey.eventsAttended === null ? '—' : journey.eventsAttended}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Events Attended
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {journey.spocAssignments}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  SPOC Roles
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {rate === null ? '—' : `${rate}%`}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Attendance Rate
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-black/[0.06] dark:border-white/[0.08] pt-3.5 text-[12px] text-[#777570] dark:text-[#A39E96]">
            <span>
              Approved Tasks: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{journey.tasksCompleted}</strong>
            </span>
            <span>
              Squads Joined: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{journey.squadsJoined}</strong>
            </span>
            <span>
              Certificates Earned: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{journey.certificatesEarned}</strong>
            </span>
          </div>
        </section>

        {/* Full Event History Panel */}
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
            <div>
              <h2 className="m-0 font-display text-[18px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                Complete Event History
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                {filtered.length} recorded participation entries
              </p>
            </div>
            <div className="inline-flex rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] p-1 self-start">
              {(['all', 'organizing', 'attending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`m-0 border-0 rounded-full px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer transition-colors ${
                    filter === tab
                      ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-transparent text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  {tab === 'all' ? `All (${events.length})` : tab}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[16px] bg-[#EAE7E0]/60 dark:bg-[#252421] p-8 text-center text-xs text-[#777570] dark:text-[#A39E96]">
              No event history entries in this academic year window.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((ev) => (
                <article
                  key={ev.eventId}
                  className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F4F3EF]/85 dark:bg-[#171614] p-4 border border-black/[0.04] dark:border-white/[0.06] hover:bg-[#EAE7E0]/75 dark:hover:bg-[#242320] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#C51E2E]">
                        {ev.involvementKind === 'both'
                          ? 'Organizing & Attending'
                          : ev.involvementKind === 'organizing'
                            ? 'Organizing'
                            : 'Attending'}
                      </span>
                      <span className="text-[11px] text-[#777570] dark:text-[#A39E96]">
                        {formatDate(ev.startsAt)} {ev.venue ? `· ${ev.venue}` : ''}
                      </span>
                    </div>

                    <Link
                      href={`/workspace/events/${ev.eventId}`}
                      className="block font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF] hover:text-[#C51E2E] no-underline"
                    >
                      {ev.title}
                    </Link>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {ev.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-full bg-[#FCFBF8] dark:bg-[#242320] px-2.5 py-0.5 text-[11px] font-normal text-[#4C4943] dark:text-[#D5D1C9]"
                        >
                          {r}
                        </span>
                      ))}
                      {ev.hadRemovedAssignment && (
                        <span className="rounded-full bg-[#EAE7E0] dark:bg-[#2E2C28] px-2.5 py-0.5 text-[10px] font-medium text-[#777570]">
                          Historical Assignment Preserved
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.06] text-[11px] text-[#777570] dark:text-[#A39E96]">
                    <span className="font-medium capitalize text-[#202020] dark:text-[#F4F3EF]">
                      Attendance: {ev.attendanceStatus.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-3">
                      {ev.checkedInAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(ev.checkedInAt)}
                        </span>
                      )}
                      {ev.tasksAssigned > 0 && (
                        <span className="tabular-nums">
                          {ev.tasksApproved}/{ev.tasksAssigned} tasks
                        </span>
                      )}
                      {ev.certificate && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#C51E2E]">
                          <Award className="h-3 w-3" />
                          {ev.certificate.title}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
