'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import type {
  AcademicYearOption,
  OrganizationOverviewMetrics,
  OrganizationTrendsPayload,
} from '../../../lib/analytics/serverAnalytics';
import {
  AcademicYearSelector,
  WorkspaceNotificationPopover,
  WorkspacePillNav,
} from '../../../components/workspace/WorkspacePillNav';
import {
  AudienceGrowthChart,
  EventActivityTrendChart,
  ParticipationTrendChart,
  RegistrationsVsAttendanceChart,
} from '../../../components/workspace/AnalyticsCharts';

export function WorkspaceAnalyticsClient({
  academicYears,
  currentAcademicYearCode,
  initialOverview,
  initialTrends,
}: {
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

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#FAF7F2]">
      <div className="mx-auto w-full max-w-[1260px] px-3.5 py-4 sm:px-6 sm:py-6 space-y-5">
        <header className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-br from-[#FFFFFF] via-[#FBF8F3] to-[#F3EDE3] dark:from-[#1F1D1B] dark:via-[#1B1917] dark:to-[#171513] p-4 sm:p-6 shadow-[0_12px_36px_-14px_rgba(24,20,16,0.1)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C51E2E] hover:underline mb-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Workspace Hub</span>
              </Link>
              <h1 className="m-0 font-display text-2xl font-bold tracking-[-0.025em]">
                Organization Analytics
              </h1>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Audited cell performance, verified attendance &amp; growth · {overview.academicYearLabel}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <AcademicYearSelector
                value={academicYear}
                onChange={handleAyChange}
                years={academicYears}
                currentCode={currentAcademicYearCode}
                loading={loading}
              />
              <WorkspaceNotificationPopover />
            </div>
          </div>
          <div className="mt-5">
            <WorkspacePillNav />
          </div>
        </header>

        {/* Data accuracy notice for legacy unverified outcomes */}
        {(!overview.dataQuality.hasEventOutcomeColumn || overview.dataQuality.unverifiedPastEventsCount > 0) && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-[#FBF3E4] dark:bg-[#231D14] px-4 py-3 text-xs text-[#6B4F1D] dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              {!overview.dataQuality.hasEventOutcomeColumn
                ? 'Explicit event outcome tracking requires migration 019. Past closed events are not assumed conducted until verified.'
                : `${overview.dataQuality.unverifiedPastEventsCount} past event(s) do not have an explicit conducted outcome recorded yet and are excluded from Events Conducted.`}
            </div>
          </div>
        )}

        {/* 7 Organization Overview KPIs */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Events Conducted', val: overview.eventsConducted === null ? 'Pending' : overview.eventsConducted, accent: true },
            { label: 'Upcoming Events', val: overview.upcomingEvents },
            { label: 'Total Registrations', val: overview.totalRegistrations },
            { label: 'Audience Reached', val: overview.audienceReached, sub: `${overview.totalEventVisits} visits` },
            { label: 'Core Team Members', val: overview.coreTeamMembers },
            { label: 'Speakers Hosted', val: overview.speakersHosted },
            { label: 'Certificates Issued', val: overview.certificatesIssued },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-3.5 shadow-xs"
            >
              <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">{k.label}</div>
              <div className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${k.accent ? 'text-[#C51E2E]' : ''}`}>
                {k.val}
              </div>
              {k.sub && <div className="mt-0.5 text-[10px] text-[#787067] dark:text-[#9D948B]">{k.sub}</div>}
            </div>
          ))}
        </section>

        {/* 4 Trend Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
            <h2 className="m-0 font-display text-base font-bold">1. Event Activity Over Time</h2>
            <p className="mt-0.5 mb-4 text-xs text-[#787067] dark:text-[#9D948B]">
              Scheduled events vs. confirmed conducted events per month
            </p>
            <EventActivityTrendChart points={trends.monthlySeries} />
          </section>

          <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
            <h2 className="m-0 font-display text-base font-bold">2. Audience Growth Over Time</h2>
            <p className="mt-0.5 mb-4 text-xs text-[#787067] dark:text-[#9D948B]">
              Cumulative unique verified participants reached
            </p>
            <AudienceGrowthChart points={trends.monthlySeries} />
          </section>

          <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
            <h2 className="m-0 font-display text-base font-bold">3. Registrations vs. Verified Attendance</h2>
            <p className="mt-0.5 mb-4 text-xs text-[#787067] dark:text-[#9D948B]">
              Confirmed registrations compared strictly against QR check-in logs
            </p>
            <RegistrationsVsAttendanceChart comparisons={trends.eventComparisons} />
          </section>

          <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
            <h2 className="m-0 font-display text-base font-bold">4. Event Participation Trends</h2>
            <p className="mt-0.5 mb-4 text-xs text-[#787067] dark:text-[#9D948B]">
              Attendance conversion rate per event
            </p>
            <ParticipationTrendChart comparisons={trends.eventComparisons} />
          </section>
        </div>
      </div>
    </div>
  );
}
