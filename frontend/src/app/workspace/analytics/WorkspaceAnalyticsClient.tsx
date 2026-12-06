'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft } from 'lucide-react';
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
      </div>
    </WorkspaceAmbientShell>
  );
}
