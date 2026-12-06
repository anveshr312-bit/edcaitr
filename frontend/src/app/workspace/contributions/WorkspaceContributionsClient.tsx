'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Users } from 'lucide-react';
import type {
  AcademicYearOption,
  MemberContributionsPayload,
} from '../../../lib/analytics/serverAnalytics';
import {
  AcademicYearSelector,
  WorkspaceNotificationPopover,
  WorkspacePillNav,
} from '../../../components/workspace/WorkspacePillNav';

export function WorkspaceContributionsClient({
  academicYears,
  currentAcademicYearCode,
  initialData,
}: {
  academicYears: AcademicYearOption[];
  currentAcademicYearCode: string;
  initialData: MemberContributionsPayload;
}) {
  const [academicYear, setAcademicYear] = useState(initialData.academicYear);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(initialData);

  const handleAyChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics/me/contributions?academicYear=${encodeURIComponent(nextAy)}`);
      if (res.ok) setData(await res.json());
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
              <Link href="/workspace" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C51E2E] hover:underline mb-1">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Workspace Hub</span>
              </Link>
              <h1 className="m-0 font-display text-2xl font-bold tracking-[-0.025em]">Contributions</h1>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Task approvals, operational squad history &amp; activity timeline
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Task Breakdown */}
          <section className="lg:col-span-5 rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="m-0 font-display text-lg font-bold">Task Execution Breakdown</h2>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Only approved deliverables count as completed tasks
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] p-3.5">
                <div className="text-[11px] text-[#787067]">Approved (Completed)</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#C51E2E] tabular-nums">
                  {data.taskBreakdown.approved}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] p-3.5">
                <div className="text-[11px] text-[#787067]">Submitted (Pending Review)</div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.taskBreakdown.submitted}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] p-3.5">
                <div className="text-[11px] text-[#787067]">In Progress</div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.taskBreakdown.inProgress}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] p-3.5">
                <div className="text-[11px] text-[#787067]">To Do / Revisions</div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.taskBreakdown.todo + data.taskBreakdown.changesRequested}
                </div>
              </div>
            </div>
          </section>

          {/* Operational Squad History */}
          <section className="lg:col-span-7 rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="m-0 font-display text-lg font-bold">Operational Squad History</h2>
                <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                  Includes both active and historical squad participations
                </p>
              </div>
              <Users className="h-4 w-4 text-[#C51E2E]" />
            </div>

            {data.squadHistory.length === 0 ? (
              <p className="text-xs text-[#787067]">No operational squad assignments recorded in this window.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.squadHistory.map((sq) => (
                  <div
                    key={sq.teamCode}
                    className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF7F2]/80 dark:bg-[#151412] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#C51E2E]">
                        {sq.teamCode}
                      </span>
                      <span className="text-[10px] font-medium text-[#787067]">
                        {sq.isCurrentlyActive ? 'Active' : 'Past Squad'}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-sm font-bold">{sq.teamName}</div>
                    <div className="mt-0.5 text-[11px] text-[#787067]">
                      {sq.eventsCount} event(s) · {sq.coordinatorEventsCount} as Coordinator
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Full Recent Activity Timeline */}
        <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="m-0 font-display text-lg font-bold">Activity &amp; Contribution Timeline</h2>
            <CheckCircle2 className="h-4 w-4 text-[#C51E2E]" />
          </div>
          {data.recentActivity.length === 0 ? (
            <p className="text-xs text-[#787067]">No contributions recorded in this academic year window.</p>
          ) : (
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {data.recentActivity.map((act) => (
                <Link
                  key={act.id}
                  href={act.href}
                  className="flex items-center justify-between gap-3 py-3 hover:opacity-80 transition-opacity"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{act.title}</div>
                    <div className="text-[11px] text-[#787067] truncate">{act.detail}</div>
                  </div>
                  <span className="text-[11px] text-[#787067] shrink-0 tabular-nums">
                    {new Date(act.timestamp).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
