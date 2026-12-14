'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, ArrowUpRight, Award, Mic, QrCode, Users } from 'lucide-react';
import type {
  AcademicYearOption,
  OrganizationOverviewMetrics,
  OrganizationTrendsPayload,
} from '../../../lib/analytics/serverAnalytics';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';
import {
  AudienceGrowthChart,
  EventActivityTrendChart,
  ParticipationTrendChart,
  RegistrationsVsAttendanceChart,
} from '../../../components/workspace/AnalyticsCharts';

export function WorkspaceAnalyticsClient({
  userId,
  fullName,
  avatarUrl,
  academicYears,
  currentAcademicYearCode,
  initialOverview,
  initialTrends,
}: {
  userId?: string;
  fullName?: string;
  avatarUrl?: string | null;
  academicYears: AcademicYearOption[];
  currentAcademicYearCode: string;
  initialOverview: OrganizationOverviewMetrics;
  initialTrends: OrganizationTrendsPayload;
}) {
  const [academicYear, setAcademicYear] = useState(initialOverview.academicYear);
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(initialOverview);
  const [trends, setTrends] = useState(initialTrends);
  const [eventFilter, setEventFilter] = useState<'all' | 'conducted' | 'live_upcoming'>('all');

  const allBreakdowns = trends.eventBreakdowns ?? trends.eventComparisons;
  const filteredBreakdowns = useMemo(() => {
    return allBreakdowns.filter((ev) => {
      if (eventFilter === 'conducted') {
        return ev.outcome === 'conducted' || ev.status === 'closed' || ev.status === 'archived';
      }
      if (eventFilter === 'live_upcoming') {
        return ev.status === 'published' || ev.status === 'ongoing' || ev.status === 'wrap_up';
      }
      return true;
    });
  }, [allBreakdowns, eventFilter]);

  const formatShortDate = (iso: string | null) => {
    if (!iso) return 'Date TBA';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Date TBA';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  };

  const handleAyChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setLoading(true);
    try {
      const qs = `?academicYear=${encodeURIComponent(nextAy)}`;
      const [orgRes, trendRes] = await Promise.all([
        fetch(`/api/analytics/organization${qs}`),
        fetch(`/api/analytics/organization/trends${qs}`),
      ]);
      if (orgRes.ok) setOverview(await orgRes.json());
      if (trendRes.ok) setTrends(await trendRes.json());
    } finally {
      setLoading(false);
    }
  };

  const conversionRate =
    overview.totalRegistrations > 0
      ? Math.round((overview.audienceReached / overview.totalRegistrations) * 100)
      : 0;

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

        {/* Open Typography Summary Header */}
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
              <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.1] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
                Organization Analytics
              </h1>
              <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
                Audited cell performance, verified attendance &amp; audience growth · {overview.academicYearLabel}
              </p>
            </div>

            {/* Open Hero Typography Metrics */}
            <div className="flex flex-wrap items-end gap-8 sm:gap-11">
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#C51E2E]">
                  {overview.eventsConducted === null ? '—' : overview.eventsConducted}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Events Conducted
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {overview.totalRegistrations}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Registrations
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {overview.audienceReached}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Audience Reached ({conversionRate}%)
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {overview.coreTeamMembers}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Core Team
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Metric Strip */}
          <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-black/[0.06] dark:border-white/[0.08] pt-3.5 text-[12px] text-[#777570] dark:text-[#A39E96]">
            <span>
              Upcoming Events: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{overview.upcomingEvents}</strong>
            </span>
            <span>
              Verified Visits: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{overview.totalEventVisits}</strong>
            </span>
            <span>
              Speakers Hosted: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{overview.speakersHosted}</strong>
            </span>
            <span>
              Certificates Issued: <strong className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">{overview.certificatesIssued}</strong>
            </span>
          </div>
        </section>

        {/* Data accuracy notice for legacy unverified outcomes */}
        {(!overview.dataQuality.hasEventOutcomeColumn || overview.dataQuality.unverifiedPastEventsCount > 0) && (
          <div className="flex items-start gap-2.5 rounded-[16px] bg-[#EAE7E0]/90 dark:bg-[#242320] px-4 py-3 text-xs text-[#4C4943] dark:text-[#D5D1C9]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C51E2E]" />
            <div>
              {!overview.dataQuality.hasEventOutcomeColumn
                ? 'Explicit event outcome tracking requires migration 019. Past closed events are not assumed conducted until verified.'
                : `${overview.dataQuality.unverifiedPastEventsCount} past event(s) do not have an explicit conducted outcome recorded yet and are excluded from Events Conducted.`}
            </div>
          </div>
        )}

        {/* 4 Trend Charts in Asymmetric / Balanced Elevated Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-6 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
            <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
              Event Activity Over Time
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#777570] dark:text-[#A39E96]">
              Scheduled events vs. confirmed conducted events per month
            </p>
            <EventActivityTrendChart points={trends.monthlySeries} />
          </section>

          <section className="lg:col-span-6 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
            <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
              Audience Growth Over Time
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#777570] dark:text-[#A39E96]">
              Cumulative unique verified participants reached
            </p>
            <AudienceGrowthChart points={trends.monthlySeries} />
          </section>

          <section className="lg:col-span-7 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
            <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
              Registrations vs. Verified Attendance
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#777570] dark:text-[#A39E96]">
              Confirmed registrations compared strictly against QR check-in logs
            </p>
            <RegistrationsVsAttendanceChart comparisons={trends.eventComparisons} />
          </section>

          <section className="lg:col-span-5 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
            <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
              Event Participation Conversion
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#777570] dark:text-[#A39E96]">
              Verified turnout percentage per event
            </p>
            <ParticipationTrendChart comparisons={trends.eventComparisons} />
          </section>
        </div>

        {/* All Events Breakdown */}
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="m-0 font-display text-[18px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                All Events Breakdown
              </h2>
              <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                Per-event speakers, registrations, verified attendance, certificates &amp; leads ({filteredBreakdowns.length})
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#EAE7E0]/80 dark:bg-[#2A2825] p-0.5 self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'conducted', label: 'Conducted' },
                  { id: 'live_upcoming', label: 'Live & Upcoming' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEventFilter(tab.id)}
                  className={`rounded-full border-0 px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                    eventFilter === tab.id
                      ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-transparent text-[#777570] dark:text-[#9E9A93]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredBreakdowns.length === 0 ? (
            <div className="rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] p-6 text-center text-xs text-[#777570]">
              No events match this filter in {overview.academicYearLabel}.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wide text-[#777570] dark:text-[#A39E96]">
                      <th className="py-2.5 pr-4">Event</th>
                      <th className="py-2.5 px-3">Speakers</th>
                      <th className="py-2.5 px-3">Registrations</th>
                      <th className="py-2.5 px-3">Verified Attendance</th>
                      <th className="py-2.5 px-3">Certificates</th>
                      <th className="py-2.5 pl-3">Event Lead / SPOC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                    {filteredBreakdowns.map((ev) => (
                      <tr key={ev.eventId} className="hover:bg-[#F4F3EF]/60 dark:hover:bg-white/[0.02]">
                        <td className="py-3 pr-4">
                          <Link
                            href={`/workspace/events/${ev.eventId}`}
                            className="inline-flex items-center gap-1 font-medium text-[#202020] dark:text-[#F4F3EF] hover:text-[#C51E2E] no-underline"
                          >
                            <span>{ev.title}</span>
                            <ArrowUpRight className="h-3 w-3 opacity-60" />
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#777570]">
                            <span>{formatShortDate(ev.startsAt)}</span>
                            <span>·</span>
                            <span className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2 py-0.5 text-[10px] font-medium uppercase text-[#202020] dark:text-[#F4F3EF]">
                              {ev.outcome || ev.status}
                            </span>
                            {ev.isPaid && ev.feeAmount ? (
                              <span className="rounded-full bg-[#C51E2E]/10 px-2 py-0.5 text-[10px] font-medium text-[#C51E2E]">
                                ₹{ev.feeAmount}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                            {ev.speakersCount}
                          </div>
                          {ev.speakerNames.length > 0 && (
                            <div
                              className="mt-0.5 text-[11px] text-[#777570] max-w-[180px] truncate"
                              title={ev.speakerNames.join(', ')}
                            >
                              {ev.speakerNames.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                          {ev.registrations}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                            {ev.verifiedAttendance}
                          </span>
                          {ev.attendanceRatePct !== null && (
                            <span className="ml-1.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                              {ev.attendanceRatePct}%
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                          {ev.certificatesIssued}
                        </td>
                        <td className="py-3 pl-3 align-top text-[#202020] dark:text-[#F4F3EF]">
                          <div>{ev.leadName || '—'}</div>
                          {ev.spocNames.length > 1 && (
                            <div className="mt-0.5 text-[11px] text-[#777570]">
                              SPOCs: {ev.spocNames.join(', ')}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="md:hidden space-y-3">
                {filteredBreakdowns.map((ev) => (
                  <div
                    key={ev.eventId}
                    className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#F4F3EF] dark:bg-[#171615] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/workspace/events/${ev.eventId}`}
                          className="font-display text-sm font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:text-[#C51E2E]"
                        >
                          {ev.title}
                        </Link>
                        <div className="mt-0.5 text-[11px] text-[#777570]">
                          {formatShortDate(ev.startsAt)} · {ev.leadName ? `Lead: ${ev.leadName}` : 'No lead assigned'}
                        </div>
                      </div>
                      <span className="rounded-full bg-white dark:bg-[#242321] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#202020] dark:text-[#F4F3EF] shrink-0">
                        {ev.outcome || ev.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="rounded-xl bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2 px-1">
                        <div className="flex items-center justify-center gap-1 text-xs font-medium tabular-nums">
                          <Mic className="h-3 w-3 text-[#777570]" />
                          {ev.speakersCount}
                        </div>
                        <div className="text-[9px] text-[#777570]">Speakers</div>
                      </div>
                      <div className="rounded-xl bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2 px-1">
                        <div className="flex items-center justify-center gap-1 text-xs font-medium tabular-nums">
                          <Users className="h-3 w-3 text-[#777570]" />
                          {ev.registrations}
                        </div>
                        <div className="text-[9px] text-[#777570]">Regs</div>
                      </div>
                      <div className="rounded-xl bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2 px-1">
                        <div className="flex items-center justify-center gap-1 text-xs font-medium tabular-nums">
                          <QrCode className="h-3 w-3 text-[#C51E2E]" />
                          {ev.verifiedAttendance}
                        </div>
                        <div className="text-[9px] text-[#777570]">
                          {ev.attendanceRatePct !== null ? `${ev.attendanceRatePct}%` : 'Attend.'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2 px-1">
                        <div className="flex items-center justify-center gap-1 text-xs font-medium tabular-nums">
                          <Award className="h-3 w-3 text-[#777570]" />
                          {ev.certificatesIssued}
                        </div>
                        <div className="text-[9px] text-[#777570]">Certs</div>
                      </div>
                    </div>

                    {ev.speakerNames.length > 0 && (
                      <div className="text-[11px] text-[#777570] truncate">
                        Speakers: {ev.speakerNames.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
