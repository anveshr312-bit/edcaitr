'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileEdit,
  FolderKanban,
  HelpCircle,
  Plus,
  QrCode,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AcademicYearOption,
  MemberContributionsPayload,
  MemberEventHistoryItem,
  OrganizationOverviewMetrics,
  OrganizationTrendsPayload,
  PersonalJourneyMetrics,
} from '../../lib/analytics/serverAnalytics';
import {
  AcademicYearSelector,
  WorkspaceNotificationPopover,
  WorkspacePillNav,
} from './WorkspacePillNav';
import { CompactActivitySparkChart } from './AnalyticsCharts';

const DOMAIN_TITLES: Record<string, string> = {
  research_digital: 'Research & Digital',
  programs_experiences: 'Programs & Experiences',
  partnerships_ecosystem: 'Partnerships & Ecosystem',
};

const ROLE_LABELS: Record<string, string> = {
  director: 'Director',
  advisor: 'Advisor',
  core_team: 'Core Team',
};

export interface WorkspaceHubProps {
  identity: {
    id: string;
    fullName: string;
    role: string;
    domain: string | null;
    designation: string | null;
    membershipStatus: string;
    avatarUrl: string | null;
    effectiveFrom: string | null;
  };
  academicYears: AcademicYearOption[];
  currentAcademicYearCode: string;
  initialAcademicYear: string;
  initialOverview: OrganizationOverviewMetrics;
  initialTrends: OrganizationTrendsPayload;
  initialJourney: PersonalJourneyMetrics;
  initialEventHistory: MemberEventHistoryItem[];
  initialContributions: MemberContributionsPayload;
  activeEvents: {
    id: string;
    title: string;
    slug: string;
    status: string;
    starts_at: string | null;
    venue: string | null;
  }[];
  draftEventsCount: number;
  totalEventsCount: number;
  openTasks: {
    id: string;
    event_id: string;
    team_code: string;
    title: string;
    status: string;
    blocker_note: string | null;
    eventTitle: string;
  }[];
  myTeams: {
    id: string;
    event_id: string;
    team_code: string;
    team_name: string;
    is_coordinator: boolean;
    eventTitle: string;
  }[];
}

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

function formatShortTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

const ATTENDANCE_BADGE: Record<
  MemberEventHistoryItem['attendanceStatus'],
  { label: string; cls: string }
> = {
  present: {
    label: 'Staff Present',
    cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  checked_in: {
    label: 'Checked In',
    cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  excused: {
    label: 'Excused',
    cls: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  absent: {
    label: 'Absent',
    cls: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  upcoming: {
    label: 'Scheduled',
    cls: 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5C544B] dark:text-[#B5ACA3]',
  },
  not_recorded: {
    label: 'Not recorded',
    cls: 'bg-black/[0.05] dark:bg-white/[0.08] text-[#787067] dark:text-[#9D948B]',
  },
};

export function WorkspaceHubClient({
  identity,
  academicYears,
  currentAcademicYearCode,
  initialAcademicYear,
  initialOverview,
  initialTrends,
  initialJourney,
  initialEventHistory,
  initialContributions,
  activeEvents,
  draftEventsCount,
  totalEventsCount,
  openTasks,
  myTeams,
}: WorkspaceHubProps) {
  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [loadingAy, setLoadingAy] = useState(false);

  const [overview, setOverview] = useState(initialOverview);
  const [trends, setTrends] = useState(initialTrends);
  const [journey, setJourney] = useState(initialJourney);
  const [eventHistory, setEventHistory] = useState(initialEventHistory);
  const [contributions, setContributions] = useState(initialContributions);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'organizing' | 'attending'>('all');

  const handleAcademicYearChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setLoadingAy(true);
    try {
      const qs = `?academicYear=${encodeURIComponent(nextAy)}`;
      const [orgRes, trendRes, meRes, evRes, contribRes] = await Promise.all([
        fetch(`/api/analytics/organization${qs}`),
        fetch(`/api/analytics/organization/trends${qs}`),
        fetch(`/api/analytics/me${qs}`),
        fetch(`/api/analytics/me/events${qs}`),
        fetch(`/api/analytics/me/contributions${qs}`),
      ]);

      if (orgRes.ok) setOverview(await orgRes.json());
      if (trendRes.ok) setTrends(await trendRes.json());
      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.journey) setJourney(meJson.journey);
      }
      if (evRes.ok) {
        const evJson = await evRes.json();
        if (Array.isArray(evJson.events)) setEventHistory(evJson.events);
      }
      if (contribRes.ok) setContributions(await contribRes.json());
    } finally {
      setLoadingAy(false);
    }
  };

  const firstName = identity.fullName.split(' ')[0] || 'Member';
  const roleLabel = ROLE_LABELS[identity.role] ?? identity.role.replace('_', ' ');
  const domainLabel = identity.domain
    ? DOMAIN_TITLES[identity.domain] ?? identity.domain
    : identity.designation || 'Operations';

  const primaryQrEvent = activeEvents[0];
  const filteredHistory = eventHistory.filter((item) => {
    if (historyFilter === 'all') return true;
    if (historyFilter === 'organizing') return item.involvementKind === 'organizing' || item.involvementKind === 'both';
    return item.involvementKind === 'attending' || item.involvementKind === 'both';
  });

  const ringRate = journey.attendanceRatePct ?? 0;
  const ringCircumference = 2 * Math.PI * 34;
  const ringDashOffset =
    journey.attendanceRatePct === null
      ? ringCircumference
      : ringCircumference - (Math.min(100, ringRate) / 100) * ringCircumference;

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#FAF7F2]">
      <div className="mx-auto w-full max-w-[1260px] px-3.5 py-4 sm:px-6 sm:py-6 space-y-5">
        {/* ── A. WELCOME & MEMBER IDENTITY + GLOBAL ACADEMIC-YEAR & NOTIFICATION POPOVER ── */}
        <header className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-br from-[#FFFFFF] via-[#FBF8F3] to-[#F3EDE3] dark:from-[#1F1D1B] dark:via-[#1B1917] dark:to-[#171513] p-4 sm:p-6 shadow-[0_12px_36px_-14px_rgba(24,20,16,0.1)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#EFE8DC] dark:bg-[#2A2622]">
                {identity.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={identity.avatarUrl}
                    alt={identity.fullName}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-xl font-bold text-[#C51E2E]">
                    {firstName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C51E2E]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C51E2E]" />
                    <span>{roleLabel}</span>
                  </span>
                  <span className="text-xs font-medium text-[#5C544B] dark:text-[#B5ACA3] truncate">
                    {domainLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold capitalize text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {identity.membershipStatus}
                  </span>
                </div>

                <h1 className="m-0 font-display text-2xl sm:text-[1.85rem] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#FAF7F2] truncate">
                  Welcome back, {firstName}.
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
              <AcademicYearSelector
                value={academicYear}
                onChange={handleAcademicYearChange}
                years={academicYears}
                currentCode={currentAcademicYearCode}
                loading={loadingAy}
              />
              <WorkspaceNotificationPopover />
              <Link
                href={`/members/${identity.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/95 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] shadow-xs hover:border-[#C51E2E]/45 transition-all"
              >
                <span>My Dossier</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#C51E2E]" />
              </Link>
            </div>
          </div>

          {/* Pill Navigation Bar */}
          <div className="mt-5">
            <WorkspacePillNav />
          </div>

          {/* G. Quick Access & Existing Operations Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/[0.06] dark:border-white/[0.08] pt-4">
            <Link
              href={primaryQrEvent ? `/workspace/events/${primaryQrEvent.id}/checkin` : '/workspace/events'}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#A61725] transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Scan QR</span>
            </Link>
            <Link
              href="/workspace/events/new"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C51E2E]/30 bg-[#C51E2E]/8 px-3.5 py-2 text-xs font-semibold text-[#C51E2E] hover:bg-[#C51E2E]/15 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Event</span>
            </Link>
            <Link
              href="/workspace/events?status=draft"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
            >
              <FileEdit className="h-3.5 w-3.5 text-amber-600" />
              <span>Drafts ({draftEventsCount})</span>
            </Link>
            <Link
              href={primaryQrEvent ? `/workspace/events/${primaryQrEvent.id}/tasks` : '/workspace/contributions'}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
            >
              <ClipboardList className="h-3.5 w-3.5 text-[#5C544B] dark:text-[#B5ACA3]" />
              <span>My Tasks ({openTasks.length})</span>
            </Link>
            <Link
              href="/workspace/calendar"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
            >
              <Calendar className="h-3.5 w-3.5 text-[#5C544B] dark:text-[#B5ACA3]" />
              <span>Master Calendar</span>
            </Link>
            <Link
              href="/workspace/events"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
            >
              <FolderKanban className="h-3.5 w-3.5 text-[#5C544B] dark:text-[#B5ACA3]" />
              <span>All Events ({totalEventsCount})</span>
            </Link>
            {primaryQrEvent && (
              <Link
                href={`/workspace/events/${primaryQrEvent.id}/registrations`}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
              >
                <Users className="h-3.5 w-3.5 text-[#5C544B] dark:text-[#B5ACA3]" />
                <span>Registrations</span>
              </Link>
            )}
          </div>
        </header>

        {/* Domain assignment prompt if unassigned */}
        {identity.role === 'core_team' && !identity.domain && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#C51E2E]/35 bg-[#F7F1E8] dark:bg-[#211C18] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#5C544B] dark:text-[#B5ACA3]">
              <HelpCircle className="h-4 w-4 text-[#C51E2E] shrink-0" />
              <span>Choose your operating domain in Profile (Research &amp; Digital, Programs, or Partnerships).</span>
            </div>
            <Link href="/account/profile" className="font-bold text-[#C51E2E] whitespace-nowrap hover:underline">
              Set Domain →
            </Link>
          </div>
        )}

        {/* ── ASYMMETRIC BENTO: ORGANIZATION OVERVIEW + ANALYTICS (LEFT) & MY EDC JOURNEY (RIGHT) ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT 8 COLS: Organization Overview + Compact Analytics */}
          <div className="xl:col-span-8 space-y-5">
            {/* B. Organization Overview */}
            <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-b from-[#FFFFFF] to-[#F7F2EA] dark:from-[#1F1D1B] dark:to-[#191715] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                    Organization Overview
                  </h2>
                  <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                    Verified cell telemetry · {overview.academicYearLabel}
                  </p>
                </div>
                <Link
                  href="/workspace/analytics"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C51E2E] hover:underline"
                >
                  <span>Explore Analytics</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] border border-black/[0.05] dark:border-white/[0.06] p-3.5">
                  <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Events Conducted</div>
                  <div className="mt-1.5 font-display text-2xl font-bold text-[#C51E2E] tabular-nums">
                    {overview.eventsConducted === null ? 'Pending' : overview.eventsConducted}
                  </div>
                  <div className="mt-1 text-[10px] text-[#787067] dark:text-[#9D948B]">
                    {overview.dataQuality.unverifiedPastEventsCount > 0
                      ? `${overview.dataQuality.unverifiedPastEventsCount} unverified past`
                      : 'Confirmed outcomes'}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] border border-black/[0.05] dark:border-white/[0.06] p-3.5">
                  <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Upcoming Events</div>
                  <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                    {overview.upcomingEvents}
                  </div>
                  <div className="mt-1 text-[10px] text-[#787067] dark:text-[#9D948B]">
                    Scheduled active
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] border border-black/[0.05] dark:border-white/[0.06] p-3.5">
                  <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Total Registrations</div>
                  <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                    {overview.totalRegistrations}
                  </div>
                  <div className="mt-1 text-[10px] text-[#787067] dark:text-[#9D948B]">
                    Confirmed &amp; pending
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] border border-black/[0.05] dark:border-white/[0.06] p-3.5">
                  <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Audience Reached</div>
                  <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                    {overview.audienceReached}
                  </div>
                  <div className="mt-1 text-[10px] text-[#787067] dark:text-[#9D948B]">
                    {overview.totalEventVisits} total visits
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#F4EEE4] dark:bg-[#23201D] px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Core Team Members</div>
                    <div className="font-display text-lg font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                      {overview.coreTeamMembers}
                    </div>
                  </div>
                  <Users className="h-4 w-4 text-[#787067] shrink-0 hidden sm:block" />
                </div>

                <div className="rounded-2xl bg-[#F4EEE4] dark:bg-[#23201D] px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Speakers Hosted</div>
                    <div className="font-display text-lg font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                      {overview.speakersHosted}
                    </div>
                  </div>
                  <Sparkles className="h-4 w-4 text-[#787067] shrink-0 hidden sm:block" />
                </div>

                <div className="rounded-2xl bg-[#F4EEE4] dark:bg-[#23201D] px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B]">Certificates Issued</div>
                    <div className="font-display text-lg font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                      {overview.certificatesIssued}
                    </div>
                  </div>
                  <Award className="h-4 w-4 text-[#787067] shrink-0 hidden sm:block" />
                </div>
              </div>
            </section>

            {/* C. Compact Organization Analytics */}
            <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                    Organization Analytics
                  </h2>
                  <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                    Registrations vs. verified gate attendance over time
                  </p>
                </div>
                <Link
                  href="/workspace/analytics"
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#25221E] px-3 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] hover:border-[#C51E2E]/40 transition-colors"
                >
                  <span>Full Analytics</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#C51E2E]" />
                </Link>
              </div>
              <CompactActivitySparkChart points={trends.monthlySeries} />
            </section>
          </div>

          {/* RIGHT 4 COLS: D. My EDC Journey (Personal Contribution Stats) */}
          <aside className="xl:col-span-4 rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-b from-[#FBF7F0] to-[#F2EAE0] dark:from-[#211E1B] dark:to-[#181614] p-5 sm:p-6 shadow-[0_12px_34px_-14px_rgba(24,20,16,0.1)] space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                  My EDC Journey
                </h2>
                <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                  Personal stats · {journey.academicYearLabel}
                </p>
              </div>
              <Link
                href="/workspace/journey"
                className="text-xs font-semibold text-[#C51E2E] hover:underline shrink-0"
              >
                Details →
              </Link>
            </div>

            {/* Visual Attendance Indicator Ring */}
            <div className="flex items-center gap-4 rounded-2xl bg-white/90 dark:bg-[#151412]/80 border border-black/[0.05] dark:border-white/[0.06] p-4">
              <div className="relative h-20 w-20 shrink-0">
                <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
                  <circle
                    cx="42"
                    cy="42"
                    r="34"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="text-black/[0.08] dark:text-white/[0.08]"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r="34"
                    fill="none"
                    stroke="#C51E2E"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                    {journey.attendanceRatePct === null ? '—' : `${journey.attendanceRatePct}%`}
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2]">
                  Attendance Rate
                </div>
                <p className="mt-0.5 mb-0 text-[11px] leading-relaxed text-[#787067] dark:text-[#9D948B]">
                  {journey.attendanceRatePct !== null
                    ? `${journey.eventsAttended ?? 0} verified across ${journey.eligibleAssignedEvents} eligible assigned events.`
                    : journey.eligibleAssignedEvents === 0
                      ? 'No eligible past assigned events in this window yet.'
                      : 'Staff attendance logs not yet recorded for past assigned events.'}
                </p>
              </div>
            </div>

            {/* 6 Personal Metrics */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">Events Attended</div>
                <div className="mt-1 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                  {journey.eventsAttended === null ? 'Pending' : journey.eventsAttended}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">Events Led</div>
                <div className="mt-1 font-display text-xl font-bold text-[#C51E2E] tabular-nums">
                  {journey.eventsLed}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">SPOC Assignments</div>
                <div className="mt-1 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                  {journey.spocAssignments}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">Tasks Completed</div>
                <div className="mt-1 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                  {journey.tasksCompleted}
                </div>
                <div className="text-[10px] text-[#787067] dark:text-[#9D948B]">
                  {journey.tasksSubmitted > 0 ? `${journey.tasksSubmitted} awaiting approval` : 'Approved only'}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">Squads Joined</div>
                <div className="mt-1 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                  {journey.squadsJoined}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 dark:bg-[#151412]/75 border border-black/[0.05] dark:border-white/[0.06] p-3">
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">Certificates Earned</div>
                <div className="mt-1 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
                  {journey.certificatesEarned}
                </div>
              </div>
            </div>

            <Link
              href="/workspace/contributions"
              className="flex w-full items-center justify-between rounded-2xl bg-[#1C1917] dark:bg-[#FAF7F2] px-4 py-3 text-xs font-semibold text-[#FAF7F2] dark:text-[#1C1917] hover:opacity-90 transition-opacity"
            >
              <span>View Contributions &amp; Squad History</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </aside>
        </div>

        {/* ── E. MY EVENT HISTORY (ORGANIZING VS ATTENDING) ── */}
        <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                My Event History
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Distinguishing organizing/leadership roles from event attendance · {journey.academicYearLabel}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#F5F0E8] dark:bg-[#262320] p-1 self-start">
              {(['all', 'organizing', 'attending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    historyFilter === tab
                      ? 'bg-[#1C1917] text-[#FAF7F2] dark:bg-[#FAF7F2] dark:text-[#1C1917]'
                      : 'text-[#5C544B] dark:text-[#B5ACA3]'
                  }`}
                >
                  {tab === 'all' ? `All (${eventHistory.length})` : tab}
                </button>
              ))}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.1] bg-[#FAF7F2]/60 dark:bg-black/20 p-6 text-center text-xs text-[#787067] dark:text-[#9D948B]">
              No event associations recorded in this academic year window.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredHistory.slice(0, 6).map((item) => {
                const badge = ATTENDANCE_BADGE[item.attendanceStatus];
                return (
                  <article
                    key={item.eventId}
                    className="flex gap-3.5 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF7F2]/75 dark:bg-[#161513] p-3.5 transition-colors hover:border-[#C51E2E]/35"
                  >
                    <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFE8DC] dark:bg-[#282420]">
                      {item.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-display text-sm font-bold text-[#C51E2E]">
                          {item.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            item.involvementKind === 'attending'
                              ? 'bg-black/[0.06] dark:bg-white/[0.08] text-[#5C544B] dark:text-[#D5CEC4]'
                              : 'bg-[#C51E2E]/10 text-[#C51E2E]'
                          }`}
                        >
                          {item.involvementKind === 'both'
                            ? 'Organizing & Attending'
                            : item.involvementKind === 'organizing'
                              ? 'Organizing / Lead'
                              : 'Attending'}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <Link
                        href={`/workspace/events/${item.eventId}`}
                        className="block font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2] truncate hover:text-[#C51E2E]"
                      >
                        {item.title}
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#787067] dark:text-[#9D948B]">
                        <span>{formatDate(item.startsAt)}</span>
                        {item.checkedInAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Checked in {formatShortTime(item.checkedInAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {item.roles.slice(0, 3).map((r) => (
                          <span
                            key={r}
                            className="rounded-md bg-white dark:bg-[#24211E] border border-black/[0.06] dark:border-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#1C1917] dark:text-[#FAF7F2]"
                          >
                            {r}
                          </span>
                        ))}
                        {item.tasksAssigned > 0 && (
                          <span className="text-[10px] font-medium text-[#5C544B] dark:text-[#B5ACA3]">
                            · {item.tasksApproved}/{item.tasksAssigned} tasks approved
                          </span>
                        )}
                        {item.certificate && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <Award className="h-3 w-3" />
                            Certified
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filteredHistory.length > 6 && (
            <div className="mt-4 text-right">
              <Link href="/workspace/journey" className="text-xs font-semibold text-[#C51E2E] hover:underline">
                View all {filteredHistory.length} events in My Journey →
              </Link>
            </div>
          )}
        </section>

        {/* ── F & G. RECENT ACTIVITY, UPCOMING EVENTS & LIVE OPERATIONS ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* F1. Recent Activity */}
          <section className="lg:col-span-5 rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                Recent Activity
              </h2>
              <Link href="/workspace/contributions" className="text-xs font-semibold text-[#C51E2E] hover:underline">
                Full log →
              </Link>
            </div>

            {contributions.recentActivity.length === 0 ? (
              <p className="text-xs text-[#787067] dark:text-[#9D948B]">
                No recent task, squad, attendance, or certificate activity in this window.
              </p>
            ) : (
              <div className="space-y-2.5">
                {contributions.recentActivity.slice(0, 7).map((act) => (
                  <Link
                    key={act.id}
                    href={act.href}
                    className="flex items-start justify-between gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#FAF7F2] dark:hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                        {act.title}
                      </div>
                      <div className="text-[11px] text-[#787067] dark:text-[#9D948B] truncate">
                        {act.detail}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-[#787067] dark:text-[#9D948B] tabular-nums">
                      {formatShortTime(act.timestamp)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* F2 + G. Upcoming Events & Active Event Operations */}
          <div className="lg:col-span-7 space-y-5">
            {/* Upcoming Events */}
            <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(24,20,16,0.08)]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="m-0 font-display text-lg font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#FAF7F2]">
                  Upcoming Events &amp; Gate Access
                </h2>
                <Link href="/workspace/events" className="text-xs font-semibold text-[#C51E2E] hover:underline">
                  All events ({totalEventsCount}) →
                </Link>
              </div>

              {activeEvents.length === 0 && contributions.upcomingEvents.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#151412] p-5 text-center space-y-2">
                  <p className="m-0 text-xs text-[#787067] dark:text-[#9D948B]">No live or upcoming published events right now.</p>
                  <Link
                    href="/workspace/events/new"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] px-4 py-2 text-xs font-bold text-white"
                  >
                    + Create Event
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeEvents.slice(0, 4).map((ev) => {
                    const upMeta = contributions.upcomingEvents.find((u) => u.eventId === ev.id);
                    return (
                      <div
                        key={ev.id}
                        className="flex flex-col justify-between rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF7F2]/80 dark:bg-[#151412] p-4 gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                              {ev.status}
                            </span>
                            <span className="text-[11px] font-medium text-[#787067] dark:text-[#9D948B] tabular-nums">
                              {formatDate(ev.starts_at)}
                            </span>
                          </div>
                          <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2] line-clamp-1">
                            {ev.title}
                          </h3>
                          <p className="mt-0.5 mb-0 text-[11px] text-[#787067] dark:text-[#9D948B] truncate">
                            {upMeta?.involvement ? `Role: ${upMeta.involvement}` : ev.venue || 'Venue TBA'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                          <Link
                            href={`/workspace/events/${ev.id}/checkin`}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#C51E2E] px-2.5 py-2 text-xs font-bold text-white hover:bg-[#A61725]"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>Scan QR</span>
                          </Link>
                          <Link
                            href={`/workspace/events/${ev.id}/registrations`}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#221F1C] px-2.5 py-2 text-xs font-semibold"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>Regs</span>
                          </Link>
                          <Link
                            href={`/workspace/events/${ev.id}`}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#221F1C] px-2.5 py-2 text-xs font-semibold"
                          >
                            <Settings className="h-3.5 w-3.5" />
                            <span>Manage</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Open Tasks & My Squads compact row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <section className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-4 shadow-xs">
                <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2] mb-3">
                  Open Tasks ({openTasks.length})
                </h3>
                {openTasks.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-[#787067] dark:text-[#9D948B]">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>All caught up — no open tasks.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {openTasks.slice(0, 4).map((t) => (
                      <Link
                        key={t.id}
                        href={`/workspace/events/${t.event_id}/tasks#task-${t.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] dark:bg-[#151412] p-2.5 hover:border-[#C51E2E]/40 border border-transparent transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                            {t.title}
                          </div>
                          <div className="text-[10px] text-[#787067] dark:text-[#9D948B] truncate">
                            {t.team_code} · {t.status.replace('_', ' ')} · {t.eventTitle}
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-[#787067] shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1D1B19] p-4 shadow-xs">
                <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2] mb-3">
                  My Active Squads ({myTeams.length})
                </h3>
                {myTeams.length === 0 ? (
                  <p className="m-0 text-xs text-[#787067] dark:text-[#9D948B]">
                    No active event squad assignments right now.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {myTeams.slice(0, 4).map((m) => (
                      <Link
                        key={m.id}
                        href={`/workspace/events/${m.event_id}/teams`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] dark:bg-[#151412] p-2.5 hover:border-[#C51E2E]/40 border border-transparent transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full bg-[#C51E2E]/10 px-2 py-0.5 text-[10px] font-bold text-[#C51E2E]">
                              {m.team_name}
                            </span>
                            {m.is_coordinator && (
                              <span className="text-[10px] font-semibold text-[#787067]">Lead</span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[#1C1917] dark:text-[#FAF7F2] truncate">
                            {m.eventTitle}
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-[#787067] shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
