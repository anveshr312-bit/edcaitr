'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Users } from 'lucide-react';
import type {
  AcademicYearOption,
  MemberContributionsPayload,
} from '../../../lib/analytics/serverAnalytics';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export function WorkspaceContributionsClient({
  userId,
  fullName,
  avatarUrl,
  academicYears,
  currentAcademicYearCode,
  initialData,
}: {
  userId?: string;
  fullName?: string;
  avatarUrl?: string | null;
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

  const totalTasks =
    data.taskBreakdown.approved +
    data.taskBreakdown.submitted +
    data.taskBreakdown.inProgress +
    data.taskBreakdown.todo +
    data.taskBreakdown.changesRequested;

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
              <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.1] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
                Contributions &amp; Squads
              </h1>
              <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
                Approved task execution, operational squad history &amp; verified milestone log
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-8 sm:gap-11">
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#C51E2E]">
                  {data.taskBreakdown.approved}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Approved Tasks
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {data.taskBreakdown.submitted}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  In Review
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {data.squadHistory.length}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Squads Served
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.03em] tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {totalTasks}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Total Assigned
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetrical 12-Column Bento */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left + Center Light Panels (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Task Execution Breakdown */}
            <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                    Task Execution Breakdown
                  </h2>
                  <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                    Only manager-approved deliverables count toward completed stats
                  </p>
                </div>
                <span className="font-display text-[28px] font-light tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {totalTasks > 0 ? `${Math.round((data.taskBreakdown.approved / totalTasks) * 100)}%` : '0%'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Approved', val: data.taskBreakdown.approved, highlight: true },
                  { label: 'Pending Review', val: data.taskBreakdown.submitted },
                  { label: 'In Progress', val: data.taskBreakdown.inProgress },
                  { label: 'To Do / Revisions', val: data.taskBreakdown.todo + data.taskBreakdown.changesRequested },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3.5"
                  >
                    <div className="text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">{item.label}</div>
                    <div
                      className={`mt-1.5 font-display text-[28px] font-light leading-none tabular-nums ${
                        item.highlight ? 'text-[#C51E2E]' : 'text-[#202020] dark:text-[#F4F3EF]'
                      }`}
                    >
                      {item.val}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Operational Squad History */}
            <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                    Operational Squad History
                  </h2>
                  <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                    Active and archived event squad assignments
                  </p>
                </div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] text-[#202020] dark:text-[#F4F3EF]">
                  <Users className="h-4 w-4" />
                </span>
              </div>

              {data.squadHistory.length === 0 ? (
                <p className="m-0 text-xs text-[#777570] dark:text-[#A39E96]">
                  No operational squad assignments recorded in this window.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.squadHistory.map((sq) => (
                    <div
                      key={sq.teamCode}
                      className="rounded-[16px] bg-[#F4F3EF]/90 dark:bg-[#171614] p-4 border border-black/[0.04] dark:border-white/[0.06]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#C51E2E]">
                          {sq.teamCode}
                        </span>
                        <span className="text-[11px] text-[#777570] dark:text-[#A39E96]">
                          {sq.isCurrentlyActive ? 'Active' : 'Past Squad'}
                        </span>
                      </div>
                      <div className="mt-2.5 font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                        {sq.teamName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#777570] dark:text-[#A39E96]">
                        {sq.eventsCount} event(s) · {sq.coordinatorEventsCount} as Coordinator
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Contrasting Charcoal Panel (5 cols) */}
          <section className="lg:col-span-5 rounded-[22px] bg-[#242424] dark:bg-[#1A1917] text-[#FCFBF8] p-5 sm:p-6 shadow-[0_18px_40px_-18px_rgba(20,20,20,0.45)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="m-0 font-display text-[17px] font-medium tracking-[-0.015em] text-[#FCFBF8]">
                  Activity Timeline
                </h2>
                <p className="mt-0.5 mb-0 text-xs text-white/55">
                  Recent contributions &amp; assignments
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-[#C51E2E]" />
            </div>

            {data.recentActivity.length === 0 ? (
              <p className="m-0 py-6 text-xs text-white/55">
                No contributions recorded in this academic year window.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {data.recentActivity.map((act) => (
                  <Link
                    key={act.id}
                    href={act.href}
                    className="group flex items-start justify-between gap-3 py-3 no-underline hover:opacity-90 transition-opacity"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#FCFBF8] group-hover:text-[#F3B0B7] truncate">
                        {act.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-white/55 truncate">
                        {act.detail}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <span className="text-[11px] text-white/55 tabular-nums">
                        {new Date(act.timestamp).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-white/40 group-hover:text-white/80" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceAmbientShell>
  );
}
