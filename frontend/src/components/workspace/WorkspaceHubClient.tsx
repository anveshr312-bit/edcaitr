'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileEdit,
  FolderKanban,
  MapPin,
  MoreVertical,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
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
  WorkspaceAmbientShell,
  WorkspaceNotificationPopover,
  WorkspaceTopBar,
} from './WorkspacePillNav';
import { ThemeToggleButton } from '../ui/ThemeToggle';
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
  pendingApplicationsCount?: number;
  myAssignedEventIds?: string[];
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

function formatShortDate(iso: string | null) {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function EventActionMenu({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label="Event quick actions"
        aria-expanded={open}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border-0 bg-transparent p-0 text-current opacity-70 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-all cursor-pointer"
      >
        <MoreVertical className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 w-44 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-1.5 text-[#202020] dark:text-[#F4F3EF] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.28)] z-50">
          <Link
            href={`/workspace/events/${eventId}/checkin`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#C51E2E] no-underline hover:bg-[#EAE7E0]/70 dark:hover:bg-white/[0.06]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>Scan QR</span>
          </Link>
          <Link
            href={`/workspace/events/${eventId}/registrations`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#EAE7E0]/70 dark:hover:bg-white/[0.06]"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Registrations</span>
          </Link>
          <Link
            href={`/workspace/events/${eventId}/tasks`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#EAE7E0]/70 dark:hover:bg-white/[0.06]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Tasks</span>
          </Link>
          <Link
            href={`/workspace/events/${eventId}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#EAE7E0]/70 dark:hover:bg-white/[0.06]"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            <span>Manage Event</span>
          </Link>
        </div>
      )}
    </div>
  );
}

const ATTENDANCE_LABEL: Record<MemberEventHistoryItem['attendanceStatus'], string> = {
  present: 'Present',
  checked_in: 'Checked in',
  excused: 'Excused',
  absent: 'Absent',
  upcoming: 'Scheduled',
  not_recorded: 'Not recorded',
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
  pendingApplicationsCount = 0,
  myAssignedEventIds = [],
}: WorkspaceHubProps) {
  const isDirector = identity.role === 'director';
  const isAdvisor = identity.role === 'advisor';
  const assignedEventIdSet = new Set(myAssignedEventIds);
  const myAssignedActiveEvents = activeEvents.filter((ev) => assignedEventIdSet.has(ev.id));
  const prioritizedActiveEvents =
    myAssignedActiveEvents.length > 0
      ? [
          ...myAssignedActiveEvents,
          ...activeEvents.filter((ev) => !assignedEventIdSet.has(ev.id)),
        ]
      : activeEvents;
  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [loadingAy, setLoadingAy] = useState(false);

  const [overview, setOverview] = useState(initialOverview);
  const [trends, setTrends] = useState(initialTrends);
  const [journey, setJourney] = useState(initialJourney);
  const [eventHistory, setEventHistory] = useState(initialEventHistory);
  const [contributions, setContributions] = useState(initialContributions);

  const [chartMode, setChartMode] = useState<'attendance' | 'registrations' | 'events'>('attendance');
  const [openAccordion, setOpenAccordion] = useState<'actions' | 'gate' | 'squads' | null>('actions');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'organizing' | 'attending'>('all');

  const handleAcademicYearChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setLoadingAy(true);
    try {
      const qs = `?academicYear=${encodeURIComponent(nextAy)}`;
      if (isDirector) {
        const [orgRes, trendRes] = await Promise.all([
          fetch(`/api/analytics/organization${qs}`),
          fetch(`/api/analytics/organization/trends${qs}`),
        ]);
        if (orgRes.ok) setOverview(await orgRes.json());
        if (trendRes.ok) setTrends(await trendRes.json());
      } else {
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
      }
    } finally {
      setLoadingAy(false);
    }
  };

  const firstName = identity.fullName.split(' ')[0] || 'Member';
  const roleLabel = ROLE_LABELS[identity.role] ?? identity.role.replace('_', ' ');
  const domainLabel = identity.domain
    ? DOMAIN_TITLES[identity.domain] ?? identity.domain
    : identity.designation || (isDirector ? 'Executive Council' : 'Core Operations');

  const primaryQrEvent = prioritizedActiveEvents[0];
  const filteredHistory = eventHistory.filter((item) => {
    if (historyFilter === 'all') return true;
    if (historyFilter === 'organizing') return item.involvementKind === 'organizing' || item.involvementKind === 'both';
    return item.involvementKind === 'attending' || item.involvementKind === 'both';
  });

  // Circular attendance arc geometry
  const ringRate = journey.attendanceRatePct ?? 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringDashOffset =
    journey.attendanceRatePct === null
      ? ringCircumference
      : ringCircumference - (Math.min(100, ringRate) / 100) * ringCircumference;

  // Top segmented bar ratios (purely proportional to real data)
  const conductedSafe = overview.eventsConducted ?? 0;
  const segTotal = Math.max(
    1,
    conductedSafe + overview.totalRegistrations + overview.audienceReached + overview.certificatesIssued
  );
  const segConductedPct = Math.max(12, Math.round((conductedSafe / segTotal) * 100));
  const segAudiencePct = Math.max(12, Math.round((overview.audienceReached / segTotal) * 100));
  const segCertsPct = Math.max(10, Math.round((overview.certificatesIssued / segTotal) * 100));
  const segRegPct = Math.max(14, 100 - segConductedPct - segAudiencePct - segCertsPct);

  // Journey right panel horizontal segments
  const jTotal = Math.max(
    1,
    journey.eventsLed + journey.spocAssignments + journey.tasksCompleted
  );
  const jLedPct = Math.max(18, Math.round((journey.eventsLed / jTotal) * 100));
  const jSpocPct = Math.max(18, Math.round((journey.spocAssignments / jTotal) * 100));
  const jTaskPct = Math.max(18, 100 - jLedPct - jSpocPct);

  // Chart headline metric
  const chartHeadlineVal =
    chartMode === 'attendance'
      ? overview.totalEventVisits
      : chartMode === 'registrations'
        ? overview.totalRegistrations
        : overview.totalEventsInScope;

  const chartHeadlineLabel =
    chartMode === 'attendance'
      ? 'verified check-ins'
      : chartMode === 'registrations'
        ? 'total registrations'
        : 'events in scope';

  // Build compact upcoming calendar week strip
  const upcomingList = contributions.upcomingEvents.length > 0
    ? contributions.upcomingEvents
    : activeEvents.map((ev) => ({
        eventId: ev.id,
        title: ev.title,
        slug: ev.slug,
        startsAt: ev.starts_at,
        venue: ev.venue,
        status: ev.status,
        involvement: null,
      }));

  const currentMonthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  // Combine open tasks + recent activity for the contrasting charcoal panel
  const darkPanelFeed = [
    ...openTasks.slice(0, 3).map((t) => ({
      id: `open-${t.id}`,
      title: t.title,
      subtitle: `${t.team_code} · ${t.eventTitle}`,
      href: `/workspace/events/${t.event_id}/tasks#task-${t.id}`,
      done: false,
    })),
    ...contributions.recentActivity.slice(0, 5).map((a) => ({
      id: `act-${a.id}`,
      title: a.title,
      subtitle: `${a.detail} · ${formatShortDate(a.timestamp)}`,
      href: a.href,
      done: a.kind === 'task_approved' || a.kind === 'attendance_verified' || a.kind === 'certificate_issued',
    })),
  ].slice(0, 5);

  const openCommandSearch = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
    );
  };

  return (
    <WorkspaceAmbientShell>
      {/* ════ MOBILE HUB EXPERIENCE (Dedicated Reference Bento + Top Background Photo) ════ */}
      <div className="md:hidden space-y-4">
        {/* Atmospheric Photo Top Hero */}
        <section className="relative -mx-3.5 -mt-4 px-4 pt-4 pb-5 overflow-hidden rounded-b-[28px]">
          {identity.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={identity.avatarUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-35 scale-105"
            />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(197,30,46,0.16),transparent_55%),radial-gradient(circle_at_top_right,rgba(245,214,148,0.45),transparent_55%)]"
            />
          )}
          {/* Frosted Gradient Overlay into Warm Canvas */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F4F3EF]/35 via-[#F4F3EF]/75 to-[#F4F3EF] dark:from-[#161514]/45 dark:via-[#161514]/82 dark:to-[#161514] backdrop-blur-[2px]"
          />

          <div className="relative z-10 space-y-5">
            {/* Compact Top Utility Row */}
            <div className="flex items-center justify-between gap-2">
              <AcademicYearSelector
                value={academicYear}
                onChange={handleAcademicYearChange}
                years={academicYears}
                currentCode={currentAcademicYearCode}
                loading={loadingAy}
              />

              <div className="flex items-center gap-1.5">
                <WorkspaceNotificationPopover />
                <button
                  type="button"
                  onClick={openCommandSearch}
                  aria-label="Search Workspace"
                  className="m-0 inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8]/90 dark:bg-[#242321]/90 p-0 text-[#202020] dark:text-[#F4F3EF] shadow-xs cursor-pointer"
                >
                  <Search className="h-4 w-4" strokeWidth={1.6} />
                </button>
                <ThemeToggleButton
                  variant="circle"
                  start="top-right"
                  blur={false}
                  className="!size-9 !border-black/[0.08] dark:!border-white/[0.1] !bg-[#FCFBF8]/90 dark:!bg-[#242321]/90"
                />
                <Link
                  href="/workspace/profile"
                  aria-label="My Profile"
                  className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8]/90 dark:bg-[#242321]/90 text-[#202020] dark:text-[#F4F3EF] shadow-xs no-underline"
                >
                  {identity.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={identity.avatarUrl} alt={identity.fullName} className="h-full w-full object-cover object-top" />
                  ) : (
                    <User className="h-4 w-4" strokeWidth={1.6} />
                  )}
                </Link>
              </div>
            </div>

            {/* Role Subtitle + Editorial Two-Tone Greeting */}
            <div className="pt-1">
              <div className="text-xs font-medium text-[#777570] dark:text-[#A39E96]">
                {roleLabel} · {domainLabel}
              </div>
              <h1 className="m-0 mt-1 font-display text-[30px] font-medium leading-[1.08] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
                Welcome back,
                <span className="block font-normal text-[#777570] dark:text-[#A39E96]">
                  {firstName},
                </span>
              </h1>
            </div>

            {/* Featured Primary Active Event Card (Matches Reference "Current Event") */}
            {primaryQrEvent ? (
              <Link
                href={`/workspace/events/${primaryQrEvent.id}`}
                className="flex items-center justify-between gap-3 rounded-[20px] border border-white/60 dark:border-white/[0.08] bg-[#FCFBF8]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md p-4 shadow-[0_12px_30px_-14px_rgba(32,32,32,0.14)] no-underline"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                    Active Desk Event
                  </div>
                  <div className="mt-0.5 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                    {primaryQrEvent.title}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#FCFBF8] dark:text-[#202020]">
                    {primaryQrEvent.status === 'ongoing' ? 'Live' : 'Active'}
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] text-[#202020] dark:text-[#F4F3EF]">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ) : (
              <Link
                href="/workspace/events/new"
                className="flex items-center justify-between gap-3 rounded-[20px] border border-white/60 dark:border-white/[0.08] bg-[#FCFBF8]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md p-4 shadow-[0_12px_30px_-14px_rgba(32,32,32,0.14)] no-underline"
              >
                <div>
                  <div className="text-[11px] font-medium text-[#777570]">Workspace Desk</div>
                  <div className="mt-0.5 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                    Create New Event
                  </div>
                </div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C51E2E] text-white">
                  <Plus className="h-4 w-4" />
                </span>
              </Link>
            )}

            {/* 2-Column Bento Stat Pair */}
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/workspace/events"
                className="rounded-[20px] border border-white/60 dark:border-white/[0.08] bg-[#FCFBF8]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md p-4 shadow-[0_10px_26px_-14px_rgba(32,32,32,0.12)] no-underline space-y-3"
              >
                <div className="flex items-center justify-between text-[#202020] dark:text-[#F4F3EF]">
                  <Calendar className="h-4 w-4 text-[#777570]" />
                  <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
                </div>
                <div>
                  <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                    {overview.upcomingEvents}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                    {isDirector ? 'Live & upcoming' : 'Upcoming events'}
                  </div>
                </div>
              </Link>

              {isDirector ? (
                <Link
                  href="/account/applications"
                  className="rounded-[20px] border border-white/60 dark:border-white/[0.08] bg-[#FCFBF8]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md p-4 shadow-[0_10px_26px_-14px_rgba(32,32,32,0.12)] no-underline space-y-3"
                >
                  <div className="flex items-center justify-between text-[#202020] dark:text-[#F4F3EF]">
                    <UserCheck className="h-4 w-4 text-[#C51E2E]" />
                    <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
                  </div>
                  <div>
                    <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                      {pendingApplicationsCount}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                      Pending apps
                    </div>
                  </div>
                </Link>
              ) : (
                <Link
                  href="/workspace/contributions"
                  className="rounded-[20px] border border-white/60 dark:border-white/[0.08] bg-[#FCFBF8]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md p-4 shadow-[0_10px_26px_-14px_rgba(32,32,32,0.12)] no-underline space-y-3"
                >
                  <div className="flex items-center justify-between text-[#202020] dark:text-[#F4F3EF]">
                    <Clock className="h-4 w-4 text-[#C51E2E]" />
                    <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
                  </div>
                  <div>
                    <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                      {openTasks.length}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                      Open tasks
                    </div>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Mobile Quick Actions Row (Role-Based) */}
        {isDirector ? (
          <section className="grid grid-cols-4 gap-2">
            <Link
              href="/workspace/analytics"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#C51E2E] py-2.5 px-1 text-[11px] font-medium text-white no-underline shadow-xs"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Analytics</span>
            </Link>
            <Link
              href="/workspace/team"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <Users className="h-4 w-4 text-[#777570]" />
              <span>Anchors</span>
            </Link>
            <Link
              href="/workspace/content"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <Sparkles className="h-4 w-4 text-[#777570]" />
              <span>Content</span>
            </Link>
            <Link
              href="/workspace/calendar"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <Calendar className="h-4 w-4 text-[#777570]" />
              <span>Calendar</span>
            </Link>
          </section>
        ) : (
          <section className="grid grid-cols-4 gap-2">
            <Link
              href="/workspace/checkin"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#C51E2E] py-2.5 px-1 text-[11px] font-medium text-white no-underline shadow-xs"
            >
              <QrCode className="h-4 w-4" />
              <span>Scan QR</span>
            </Link>
            <Link
              href="/workspace/events/new"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </Link>
            <Link
              href="/workspace/journey"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <Award className="h-4 w-4 text-[#777570]" />
              <span>Journey</span>
            </Link>
            <Link
              href="/workspace/profile"
              className="flex flex-col items-center justify-center gap-1 rounded-[16px] bg-[#FCFBF8] dark:bg-[#1E1D1B] py-2.5 px-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] border border-black/[0.05] dark:border-white/[0.08] no-underline"
            >
              <User className="h-4 w-4 text-[#777570]" />
              <span>Profile</span>
            </Link>
          </section>
        )}

        {/* Governance Queue for Director & Advisor */}
        {(isDirector || isAdvisor) && (
          <section className="space-y-2.5">
            <Link
              href="/account/applications"
              className="flex items-center justify-between rounded-[18px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-4 py-3 text-xs no-underline"
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-[#C51E2E]" />
                <div>
                  <div className="font-medium text-[#202020] dark:text-[#F4F3EF]">
                    Pending Applications ({pendingApplicationsCount})
                  </div>
                  <div className="text-[11px] text-[#777570]">
                    {isDirector ? 'Advisor, Core Team & Promotion reviews' : 'Core Team applications awaiting review'}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
            </Link>

            {overview.dataQuality.unverifiedPastEventsCount > 0 && (
              <Link
                href="/workspace/events"
                className="flex items-center justify-between rounded-[18px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs no-underline"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-medium text-amber-800 dark:text-amber-200">
                    {overview.dataQuality.unverifiedPastEventsCount} unverified past event(s) need outcome confirmation
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
              </Link>
            )}
          </section>
        )}

        {isDirector ? (
          <>
            {/* Director Mobile Executive Summary */}
            <section className="rounded-[20px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Executive EDC Snapshot
                </span>
                <Link href="/workspace/analytics" className="text-xs font-medium text-[#C51E2E] no-underline">
                  Full Analytics →
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light text-[#C51E2E] tabular-nums">
                    {overview.eventsConducted ?? '—'}
                  </div>
                  <div className="text-[10px] text-[#777570]">Conducted</div>
                </div>
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light tabular-nums">{overview.totalRegistrations}</div>
                  <div className="text-[10px] text-[#777570]">Registrations</div>
                </div>
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light tabular-nums">{overview.audienceReached}</div>
                  <div className="text-[10px] text-[#777570]">Audience</div>
                </div>
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light tabular-nums">{overview.speakersHosted}</div>
                  <div className="text-[10px] text-[#777570]">Speakers</div>
                </div>
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light tabular-nums">{overview.coreTeamMembers}</div>
                  <div className="text-[10px] text-[#777570]">Core Team</div>
                </div>
                <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2.5 px-1">
                  <div className="font-display text-lg font-light tabular-nums">{overview.certificatesIssued}</div>
                  <div className="text-[10px] text-[#777570]">Certificates</div>
                </div>
              </div>
            </section>

            {/* Director Mobile Live & Upcoming Events Monitor */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Live &amp; Upcoming Monitor
                </h2>
                <Link href="/workspace/events" className="text-xs font-medium text-[#C51E2E] no-underline">
                  All ({totalEventsCount}) →
                </Link>
              </div>
              {activeEvents.length === 0 ? (
                <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 text-xs text-[#777570]">
                  No live or upcoming published events right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeEvents.slice(0, 4).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[18px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                          {ev.title}
                        </span>
                        <span className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#202020] dark:text-[#F4F3EF] shrink-0">
                          {ev.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#777570] truncate">
                        {formatShortDate(ev.starts_at)} {ev.venue ? `· ${ev.venue}` : ''}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <Link
                          href={`/workspace/events/${ev.id}`}
                          className="rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-3 py-1 text-[11px] font-medium text-[#FCFBF8] dark:text-[#202020] no-underline"
                        >
                          Manage Event
                        </Link>
                        <Link
                          href="/workspace/analytics"
                          className="rounded-full border border-black/[0.08] dark:border-white/[0.1] px-3 py-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                        >
                          Analytics
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            {/* Advisor Oversight Strip */}
            {isAdvisor && (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/workspace/analytics"
                  className="flex items-center justify-between rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-3.5 py-2.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                >
                  <span>Org Analytics</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
                </Link>
                <Link
                  href="/workspace/team"
                  className="flex items-center justify-between rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-3.5 py-2.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                >
                  <span>Anchors Roster</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#777570]" />
                </Link>
              </div>
            )}

            {/* My Active / Live Events Strip */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  {myAssignedActiveEvents.length > 0 ? 'My Active Events' : 'Upcoming Events'}
                </h2>
                <Link
                  href="/workspace/events"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#777570] no-underline hover:text-[#202020]"
                >
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {prioritizedActiveEvents.length === 0 ? (
                <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 text-xs text-[#777570]">
                  No upcoming scheduled events right now.
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {prioritizedActiveEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="min-w-[82%] snap-start rounded-[20px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 shadow-[0_10px_28px_-16px_rgba(32,32,32,0.12)] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#202020] dark:text-[#F4F3EF]">
                          {formatShortDate(ev.starts_at)}
                        </span>
                        <span className="text-[11px] text-[#777570] uppercase">
                          {assignedEventIdSet.has(ev.id) ? 'Assigned · ' : ''}
                          {ev.status}
                        </span>
                      </div>

                      <div>
                        <Link
                          href={`/workspace/events/${ev.id}`}
                          className="block font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline truncate"
                        >
                          {ev.title}
                        </Link>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#777570] truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{ev.venue || 'Venue TBA'}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                        <Link
                          href={`/workspace/events/${ev.id}/checkin`}
                          className="rounded-full bg-[#C51E2E] px-3 py-1 text-[10px] font-medium text-white no-underline"
                        >
                          Scan QR
                        </Link>
                        <Link
                          href={`/workspace/events/${ev.id}/tasks`}
                          className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1 text-[10px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                        >
                          Tasks
                        </Link>
                        <Link
                          href={`/workspace/events/${ev.id}/registrations`}
                          className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1 text-[10px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                        >
                          Registrations
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mobile Personal Journey + Charcoal Activity Strip */}
            <section className="grid grid-cols-1 gap-3">
              <div className="rounded-[20px] border border-black/[0.05] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                    My EDC Journey
                  </span>
                  <Link href="/workspace/journey" className="text-xs font-medium text-[#C51E2E] no-underline">
                    Details →
                  </Link>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-center">
                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2 px-1">
                    <div className="font-display text-base font-light text-[#C51E2E] tabular-nums">
                      {journey.attendanceRatePct === null ? '—' : `${journey.attendanceRatePct}%`}
                    </div>
                    <div className="text-[9px] text-[#777570]">Attend.</div>
                  </div>
                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2 px-1">
                    <div className="font-display text-base font-light tabular-nums">{journey.eventsLed}</div>
                    <div className="text-[9px] text-[#777570]">Led</div>
                  </div>
                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2 px-1">
                    <div className="font-display text-base font-light tabular-nums">{journey.spocAssignments}</div>
                    <div className="text-[9px] text-[#777570]">SPOC</div>
                  </div>
                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2 px-1">
                    <div className="font-display text-base font-light tabular-nums">{journey.squadsJoined}</div>
                    <div className="text-[9px] text-[#777570]">Squads</div>
                  </div>
                  <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] py-2 px-1">
                    <div className="font-display text-base font-light tabular-nums">{journey.certificatesEarned}</div>
                    <div className="text-[9px] text-[#777570]">Certs</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[20px] bg-[#242424] text-[#FCFBF8] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[15px] font-medium">Activity &amp; Tasks</span>
                  <Link href="/workspace/contributions" className="text-xs text-white/75 no-underline">
                    View all →
                  </Link>
                </div>
                {darkPanelFeed.length === 0 ? (
                  <p className="m-0 text-xs text-white/55">No recent activity recorded yet.</p>
                ) : (
                  <div className="divide-y divide-white/[0.08]">
                    {darkPanelFeed.slice(0, 3).map((item) => (
                      <Link key={item.id} href={item.href} className="flex items-center justify-between gap-2 py-2 no-underline">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{item.title}</div>
                          <div className="text-[10px] text-white/55 truncate">{item.subtitle}</div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-white/50 shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {/* ════ DESKTOP & TABLET CREXTIO BENTO EXPERIENCE ════ */}
      <div className="hidden md:block space-y-5">
      {/* ── 1. SINGLE UNIFIED TOP NAVIGATION BAR ── */}
      <WorkspaceTopBar
        userId={identity.id}
        avatarUrl={identity.avatarUrl}
        fullName={identity.fullName}
        academicYear={academicYear}
        onAcademicYearChange={handleAcademicYearChange}
        academicYears={academicYears}
        currentAcademicYearCode={currentAcademicYearCode}
        academicYearLoading={loadingAy}
      />

      {/* ── 2. TOP SUMMARY BAND (OPEN TYPOGRAPHY + READILY ACCESSIBLE QUICK ACTIONS) ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end pt-1">
        {/* Left: Welcome Heading + Segmented Distribution Strip */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h1 className="m-0 font-sans text-[32px] sm:text-[38px] font-normal tracking-[-0.03em] leading-[1.08] text-[#202020] dark:text-[#F4F3EF]">
              Welcome back, {firstName}.
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-[#777570] dark:text-[#9E9A93]">
              <span>
                {roleLabel} · {domainLabel}
              </span>
              {identity.role === 'core_team' && !identity.domain && (
                <Link href="/workspace/profile?tab=edit" className="text-[#C51E2E] font-medium hover:underline no-underline">
                  Set domain →
                </Link>
              )}
              <span aria-hidden="true" className="opacity-40">·</span>
              <span>{overview.academicYearLabel}</span>
            </div>
          </div>

          {/* Horizontal Segmented Strip (Crextio open strip) */}
          <div className="space-y-1.5 max-w-2xl">
            <div className="grid grid-cols-4 gap-1.5 text-[11px] text-[#777570] dark:text-[#9E9A93]">
              <span>Conducted</span>
              <span>Audience</span>
              <span>Registrations</span>
              <span>Certificates</span>
            </div>
            <div className="flex items-center gap-1.5 h-8 w-full">
              <div
                className="flex h-full items-center justify-center rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-2.5 text-[11px] font-medium text-[#FCFBF8] dark:text-[#202020] tabular-nums transition-all"
                style={{ width: `${segConductedPct}%` }}
              >
                {overview.eventsConducted === null ? '—' : overview.eventsConducted}
              </div>
              <div
                className="flex h-full items-center justify-center rounded-full bg-[#C51E2E] px-2.5 text-[11px] font-medium text-white tabular-nums transition-all"
                style={{ width: `${segAudiencePct}%` }}
              >
                {overview.audienceReached}
              </div>
              <div
                className="flex h-full items-center px-3 rounded-full border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums"
                style={{
                  width: `${segRegPct}%`,
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(32,32,32,0.06) 4px, rgba(32,32,32,0.06) 8px)',
                }}
              >
                {overview.totalRegistrations}
              </div>
              <div
                className="flex h-full items-center justify-center rounded-full border border-black/[0.15] dark:border-white/[0.18] px-2.5 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums"
                style={{ width: `${segCertsPct}%` }}
              >
                {overview.certificatesIssued}
              </div>
            </div>
          </div>

          {/* Direct 1-Tap Quick Actions Bar right on the Hub first fold */}
          {isDirector ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/workspace/analytics"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-1.5 text-xs font-medium text-white no-underline shadow-[0_8px_18px_-6px_rgba(197,30,46,0.5)] transition-colors"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Organization Analytics</span>
              </Link>
              <Link
                href="/workspace/team"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] hover:bg-[#33312E] dark:bg-[#F4F3EF] dark:text-[#202020] px-3.5 py-1.5 text-xs font-medium text-[#FCFBF8] no-underline transition-colors"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Anchors Roster</span>
              </Link>
              <Link
                href="/workspace/content"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C51E2E]" />
                <span>Website Content</span>
              </Link>
              <Link
                href="/workspace/calendar"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <Calendar className="h-3.5 w-3.5 text-[#777570]" />
                <span>Master Calendar</span>
              </Link>
              <Link
                href="/account/applications"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C51E2E]" />
                <span>Applications ({pendingApplicationsCount})</span>
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/workspace/checkin"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-1.5 text-xs font-medium text-white no-underline shadow-[0_8px_18px_-6px_rgba(197,30,46,0.5)] transition-colors"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Scan QR</span>
              </Link>
              <Link
                href="/workspace/events/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] hover:bg-[#33312E] dark:bg-[#F4F3EF] dark:text-[#202020] px-3.5 py-1.5 text-xs font-medium text-[#FCFBF8] no-underline transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Event</span>
              </Link>
              <Link
                href="/workspace/journey"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <Award className="h-3.5 w-3.5 text-[#777570]" />
                <span>My Journey</span>
              </Link>
              <Link
                href="/workspace/profile"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <User className="h-3.5 w-3.5 text-[#777570]" />
                <span>My Profile</span>
              </Link>
              <Link
                href="/workspace/contributions"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-black/20 transition-colors"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#777570]" />
                <span>Tasks ({openTasks.length})</span>
              </Link>
            </div>
          )}
        </div>

        {/* Right: Prominent Open-Typography Organization Metrics */}
        <div className="lg:col-span-5 flex flex-col lg:items-end gap-2.5">
          <div className="grid grid-cols-3 gap-5 sm:gap-8 w-full lg:w-auto">
            <div>
              <div className="font-sans text-[34px] sm:text-[42px] font-light tracking-[-0.035em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                {overview.eventsConducted === null ? '—' : overview.eventsConducted}
              </div>
              <div className="mt-1.5 text-xs text-[#777570] dark:text-[#9E9A93]">
                Conducted
              </div>
            </div>

            <div>
              <div className="font-sans text-[34px] sm:text-[42px] font-light tracking-[-0.035em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                {overview.totalRegistrations}
              </div>
              <div className="mt-1.5 text-xs text-[#777570] dark:text-[#9E9A93]">
                Registrations
              </div>
            </div>

            <div>
              <div className="font-sans text-[34px] sm:text-[42px] font-light tracking-[-0.035em] leading-none text-[#C51E2E] tabular-nums">
                {overview.audienceReached}
              </div>
              <div className="mt-1.5 text-xs text-[#777570] dark:text-[#9E9A93]">
                Audience
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#777570] dark:text-[#9E9A93] tabular-nums">
            <span>
              <strong className="font-medium text-[#202020] dark:text-[#F4F3EF]">{overview.upcomingEvents}</strong> Upcoming
            </span>
            <span>
              <strong className="font-medium text-[#202020] dark:text-[#F4F3EF]">{overview.coreTeamMembers}</strong> Anchors
            </span>
            <span>
              <strong className="font-medium text-[#202020] dark:text-[#F4F3EF]">{overview.speakersHosted}</strong> Speakers
            </span>
            <span>
              <strong className="font-medium text-[#202020] dark:text-[#F4F3EF]">{overview.certificatesIssued}</strong> Certs
            </span>
          </div>
        </div>
      </section>

      {/* ── 3. ROLE-BASED DESKTOP WORKSPACE CONTENT ── */}
      {isDirector ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 5 cols: Governance Queue + Org Activity Chart */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                  Governance &amp; Action Queue
                </h2>
                <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C51E2E]">
                  Director
                </span>
              </div>

              <Link
                href="/account/applications"
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] px-4 py-3.5 no-underline hover:bg-[#EAE7E0] dark:hover:bg-[#242320] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C51E2E]/12 text-[#C51E2E]">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                      Pending Applications ({pendingApplicationsCount})
                    </div>
                    <div className="text-xs text-[#777570] dark:text-[#9E9A93] truncate">
                      Advisor, Core Team &amp; Promotion nominations
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#777570] shrink-0" />
              </Link>

              {overview.dataQuality.unverifiedPastEventsCount > 0 && (
                <Link
                  href="/workspace/events"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 no-underline hover:bg-amber-500/15 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-amber-900 dark:text-amber-200">
                        {overview.dataQuality.unverifiedPastEventsCount} Unverified Past Event(s)
                      </div>
                      <div className="text-xs text-amber-700/80 dark:text-amber-300/80">
                        Confirm conducted/cancelled outcome for accurate reporting
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
                </Link>
              )}
            </div>

            <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                    Organization Activity
                  </h2>
                  <Link
                    href="/workspace/analytics"
                    aria-label="Open full Organization Analytics"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E] hover:text-[#C51E2E] transition-colors"
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </div>

                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-sans text-[34px] font-light tracking-[-0.03em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {chartHeadlineVal}
                  </span>
                  <span className="text-xs text-[#777570] dark:text-[#9E9A93]">
                    {chartHeadlineLabel}
                  </span>
                </div>

                <div className="mt-3 inline-flex rounded-full bg-[#EAE7E0]/75 dark:bg-[#2A2825] p-0.5">
                  {(
                    [
                      { id: 'attendance', label: 'Check-ins' },
                      { id: 'registrations', label: 'Reg.' },
                      { id: 'events', label: 'Events' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setChartMode(m.id)}
                      className={`rounded-full border-0 px-2.5 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                        chartMode === m.id
                          ? 'bg-[#FCFBF8] dark:bg-[#161514] text-[#202020] dark:text-[#F4F3EF] shadow-xs'
                          : 'bg-transparent text-[#777570] dark:text-[#9E9A93]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <CompactActivitySparkChart points={trends.monthlySeries} mode={chartMode} />
            </div>
          </div>

          {/* Right 7 cols: Live & Upcoming Events Monitor + Director Quick Actions */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                    Live &amp; Upcoming Events Monitor
                  </h2>
                  <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#9E9A93]">
                    Oversight across all active and scheduled EDC events ({totalEventsCount} total)
                  </p>
                </div>
                <Link
                  href="/workspace/events"
                  className="text-xs font-medium text-[#C51E2E] no-underline hover:underline"
                >
                  All Events →
                </Link>
              </div>

              {activeEvents.length === 0 ? (
                <div className="rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] p-5 text-xs text-[#777570]">
                  No live or upcoming published events right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeEvents.slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/workspace/events/${ev.id}`}
                            className="text-sm font-medium text-[#202020] dark:text-[#F4F3EF] truncate no-underline hover:text-[#C51E2E]"
                          >
                            {ev.title}
                          </Link>
                          <span className="rounded-full bg-white dark:bg-[#242321] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#202020] dark:text-[#F4F3EF] shrink-0">
                            {ev.status}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[#777570] dark:text-[#9E9A93] truncate">
                          {formatDate(ev.starts_at)} {ev.venue ? `· ${ev.venue}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/workspace/events/${ev.id}`}
                          className="rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-3.5 py-1.5 text-xs font-medium text-[#FCFBF8] dark:text-[#202020] no-underline hover:opacity-90"
                        >
                          Manage Event
                        </Link>
                        <Link
                          href="/workspace/analytics"
                          className="rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#242321] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E]"
                        >
                          Analytics
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Organization Analytics', href: '/workspace/analytics', icon: BarChart3 },
                { label: 'Anchors Roster', href: '/workspace/team', icon: Users },
                { label: 'Website Content', href: '/workspace/content', icon: Sparkles },
                { label: 'Master Calendar', href: '/workspace/calendar', icon: Calendar },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-[18px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-4 no-underline hover:border-[#C51E2E]/40 transition-colors flex flex-col justify-between gap-3"
                  >
                    <Icon className="h-4 w-4 text-[#C51E2E]" />
                    <div className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">{item.label}</div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
      <>
      {isAdvisor && (
        <section className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-4 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/account/applications"
              className="inline-flex items-center gap-2 rounded-full bg-[#C51E2E]/10 px-3.5 py-1.5 text-xs font-semibold text-[#C51E2E] no-underline hover:bg-[#C51E2E]/15"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Pending Applications ({pendingApplicationsCount})</span>
            </Link>
            {overview.dataQuality.unverifiedPastEventsCount > 0 && (
              <Link
                href="/workspace/events"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 no-underline"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{overview.dataQuality.unverifiedPastEventsCount} unverified past event(s)</span>
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/workspace/analytics"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E]"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#777570]" />
              <span>Organization Analytics</span>
            </Link>
            <Link
              href="/workspace/team"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E]"
            >
              <Users className="h-3.5 w-3.5 text-[#777570]" />
              <span>Anchors Roster</span>
            </Link>
          </div>
        </section>
      )}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (3 cols): Photographic Profile Card + Operations Accordion */}
        <div className="xl:col-span-3 flex flex-col gap-4 order-2 xl:order-1">
          {/* Photographic Member Profile Card */}
          <div className="group relative h-[264px] w-full overflow-hidden rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#242424] shadow-[0_12px_32px_-14px_rgba(32,32,32,0.16)] transition-transform duration-200 hover:-translate-y-0.5">
            {identity.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={identity.avatarUrl}
                alt={identity.fullName}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2C2A27] via-[#242424] to-[#171615] pb-10">
                <span className="font-sans text-5xl font-light tracking-tight text-white/30 select-none">
                  {firstName.charAt(0).toUpperCase()}
                </span>
                <Link
                  href="/workspace/profile?tab=edit"
                  className="mt-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80 no-underline hover:bg-white/20 transition-colors"
                >
                  Add profile photo
                </Link>
              </div>
            )}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
            />

            <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                <div className="text-[17px] font-medium leading-tight text-white truncate">
                  {identity.fullName}
                </div>
                <div className="mt-0.5 text-xs text-white/75 truncate">
                  {identity.designation || domainLabel}
                </div>
              </div>
              <Link
                href="/workspace/profile"
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/35 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-[#C51E2E] hover:border-[#C51E2E] transition-colors"
              >
                <span>Dossier</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* Compact Accordion & Quick Operations Panel */}
          <div className="flex-1 rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-4 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] divide-y divide-black/[0.06] dark:divide-white/[0.07]">
            {/* Row 1: Quick Operations */}
            <div className="pb-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'actions' ? null : 'actions')}
                className="flex w-full items-center justify-between border-0 bg-transparent p-0 py-1 text-left text-sm font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <span>Quick Operations</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#777570] transition-transform duration-150 ${
                    openAccordion === 'actions' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'actions' && (
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <Link
                    href="/workspace/checkin"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C51E2E] px-2.5 py-2 text-xs font-medium text-white no-underline hover:bg-[#A61725] transition-colors"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Scan QR</span>
                  </Link>
                  <Link
                    href="/workspace/events/new"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EAE7E0] dark:bg-[#2A2825] px-2.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:opacity-85 transition-opacity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create</span>
                  </Link>
                  <Link
                    href="/workspace/events?status=draft"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.09] px-2.5 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                  >
                    <FileEdit className="h-3 w-3 text-[#777570]" />
                    <span>Drafts ({draftEventsCount})</span>
                  </Link>
                  <Link
                    href={primaryQrEvent ? `/workspace/events/${primaryQrEvent.id}/registrations` : '/workspace/events'}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.09] px-2.5 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                  >
                    <Users className="h-3 w-3 text-[#777570]" />
                    <span>Regs</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Row 2: Active Gate Event (with Contextual Action Menu) */}
            <div className="py-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'gate' ? null : 'gate')}
                className="flex w-full items-center justify-between border-0 bg-transparent p-0 py-1 text-left text-sm font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <span>Active Gate Event</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#777570] transition-transform duration-150 ${
                    openAccordion === 'gate' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'gate' && (
                <div className="mt-2">
                  {primaryQrEvent ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F3EF] dark:bg-[#171615] p-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#242424] text-xs font-medium text-white">
                          {primaryQrEvent.title.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                            {primaryQrEvent.title}
                          </div>
                          <div className="text-[11px] text-[#777570] dark:text-[#9E9A93] truncate">
                            {formatShortDate(primaryQrEvent.starts_at)} · {primaryQrEvent.status}
                          </div>
                        </div>
                      </div>
                      <EventActionMenu eventId={primaryQrEvent.id} />
                    </div>
                  ) : (
                    <p className="m-0 text-xs text-[#777570]">No live published event right now.</p>
                  )}
                </div>
              )}
            </div>

            {/* Row 3: Squads Summary */}
            <div className="pt-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'squads' ? null : 'squads')}
                className="flex w-full items-center justify-between border-0 bg-transparent p-0 py-1 text-left text-sm font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <span>Squad Assignments ({myTeams.length})</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#777570] transition-transform duration-150 ${
                    openAccordion === 'squads' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'squads' && (
                <div className="mt-2 space-y-1.5">
                  {myTeams.length === 0 ? (
                    <p className="m-0 text-xs text-[#777570]">No active squad assignments.</p>
                  ) : (
                    myTeams.slice(0, 3).map((m) => (
                      <Link
                        key={m.id}
                        href={`/workspace/events/${m.event_id}/teams`}
                        className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs no-underline text-[#202020] dark:text-[#F4F3EF] hover:bg-[#EAE7E0]/60 dark:hover:bg-white/[0.05]"
                      >
                        <span className="truncate">
                          <span className="font-medium text-[#C51E2E]">{m.team_code}</span> · {m.eventTitle}
                        </span>
                        <ArrowRight className="h-3 w-3 text-[#777570] shrink-0" />
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CENTER COLUMN (6 cols): Analytics Chart + Circular Attendance + Calendar Strip */}
        <div className="xl:col-span-6 flex flex-col gap-4 order-1 xl:order-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Panel A: Organization Activity Chart */}
            <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] flex flex-col justify-between transition-shadow duration-200 hover:shadow-[0_12px_34px_-12px_rgba(32,32,32,0.13)]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                    Organization Activity
                  </h2>
                  <Link
                    href="/workspace/analytics"
                    aria-label="Open full Organization Analytics"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E] hover:text-[#C51E2E] transition-colors"
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-sans text-[34px] font-light tracking-[-0.03em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {chartHeadlineVal}
                    </span>
                    <span className="text-xs text-[#777570] dark:text-[#9E9A93]">
                      {chartHeadlineLabel}
                    </span>
                  </div>
                </div>

                {/* Floating Compact Chart Mode Pills */}
                <div className="mt-3 inline-flex rounded-full bg-[#EAE7E0]/75 dark:bg-[#2A2825] p-0.5">
                  {(
                    [
                      { id: 'attendance', label: 'Check-ins' },
                      { id: 'registrations', label: 'Reg.' },
                      { id: 'events', label: 'Events' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setChartMode(m.id)}
                      className={`rounded-full border-0 px-2.5 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                        chartMode === m.id
                          ? 'bg-[#FCFBF8] dark:bg-[#161514] text-[#202020] dark:text-[#F4F3EF] shadow-xs'
                          : 'bg-transparent text-[#777570] dark:text-[#9E9A93]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <CompactActivitySparkChart points={trends.monthlySeries} mode={chartMode} />
            </div>

            {/* Panel B: Circular Attendance Indicator */}
            <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] flex flex-col justify-between transition-shadow duration-200 hover:shadow-[0_12px_34px_-12px_rgba(32,32,32,0.13)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                  Attendance
                </h2>
                <Link
                  href="/workspace/journey"
                  aria-label="Open My Journey"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] text-[#202020] dark:text-[#F4F3EF] no-underline hover:border-[#C51E2E] hover:text-[#C51E2E] transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>

              {/* Dotted Outer Ring + Refined Crimson Progress Arc */}
              <div className="my-3 flex items-center justify-center">
                <div className="relative h-36 w-36">
                  <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
                    <circle
                      cx="56"
                      cy="56"
                      r="51"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="2 5"
                      className="text-black/15 dark:text-white/15"
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-[#EAE7E0] dark:text-white/[0.07]"
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r="44"
                      fill="none"
                      stroke="#C51E2E"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    <span className="font-sans text-[28px] font-light tracking-[-0.03em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {journey.attendanceRatePct === null ? '—' : `${journey.attendanceRatePct}%`}
                    </span>
                    <span className="mt-1 text-[11px] text-[#777570] dark:text-[#9E9A93]">
                      {journey.attendanceRatePct === null ? 'Not recorded' : 'Attendance rate'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs text-[#777570] dark:text-[#9E9A93] tabular-nums">
                  <span className="font-medium text-[#202020] dark:text-[#F4F3EF]">
                    {journey.eventsAttended === null ? '0' : journey.eventsAttended}
                  </span>{' '}
                  attended · {journey.eligibleAssignedEvents} eligible
                </div>
                <Link
                  href={primaryQrEvent ? `/workspace/events/${primaryQrEvent.id}/checkin` : '/workspace/events'}
                  title="Open Gate QR Scanner"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#242424] dark:bg-[#F4F3EF] text-white dark:text-[#202020] no-underline hover:bg-[#C51E2E] dark:hover:bg-[#C51E2E] dark:hover:text-white transition-colors"
                >
                  <QrCode className="h-4 w-4" strokeWidth={1.6} />
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Center: Upcoming Events & Master Calendar Preview */}
          <div className="flex-1 rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-3">
                <span className="text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                  Upcoming Schedule
                </span>
                <span className="text-xs text-[#777570] dark:text-[#9E9A93]">
                  {currentMonthLabel}
                </span>
              </div>
              <Link
                href="/workspace/calendar"
                className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0]/80 dark:bg-[#2A2825] px-3 py-1 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#242424] hover:text-white transition-colors"
              >
                <span>Calendar</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {upcomingList.length === 0 ? (
              <div className="flex flex-1 items-center justify-between rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] px-4 py-5 text-xs text-[#777570]">
                <span>No upcoming published events scheduled.</span>
                <Link
                  href="/workspace/events/new"
                  className="rounded-full bg-[#C51E2E] px-3.5 py-1.5 font-medium text-white no-underline"
                >
                  + Create Event
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingList.slice(0, 2).map((ev, idx) => {
                  const isPrimary = idx === 0;
                  return (
                    <div
                      key={ev.eventId}
                      className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-all ${
                        isPrimary
                          ? 'bg-[#242424] dark:bg-[#111110] text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,0.4)]'
                          : 'bg-[#F4F3EF] dark:bg-[#171615] text-[#202020] dark:text-[#F4F3EF] border border-black/[0.06] dark:border-white/[0.07]'
                      }`}
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/workspace/events/${ev.eventId}`}
                          className={`block text-sm font-medium truncate no-underline hover:underline ${
                            isPrimary ? 'text-white' : 'text-[#202020] dark:text-[#F4F3EF]'
                          }`}
                        >
                          {ev.title}
                        </Link>
                        <div className={`mt-0.5 text-xs truncate ${isPrimary ? 'text-white/70' : 'text-[#777570] dark:text-[#9E9A93]'}`}>
                          {formatDate(ev.startsAt)}
                          {ev.involvement ? ` · ${ev.involvement}` : ev.venue ? ` · ${ev.venue}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase ${
                            isPrimary
                              ? 'bg-white/15 text-white'
                              : 'bg-white dark:bg-[#242321] text-[#202020] dark:text-[#F4F3EF]'
                          }`}
                        >
                          {ev.status}
                        </span>
                        <EventActionMenu eventId={ev.eventId} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (3 cols): Personal Journey Summary + Contrasting Charcoal Activity/Tasks Panel */}
        <div className="md:col-span-2 xl:col-span-3 flex flex-col gap-4 order-3">
          {/* Personal Journey Summary */}
          <div className="rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)] space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-[17px] font-medium tracking-[-0.015em] text-[#202020] dark:text-[#F4F3EF]">
                My Journey
              </h2>
              <span className="font-sans text-[26px] font-light tracking-[-0.03em] leading-none text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                {journey.eventsLed} <span className="text-xs font-normal text-[#777570]">led</span>
              </span>
            </div>

            {/* 3-Segment Horizontal Capsule Bar */}
            <div className="space-y-1.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EAE7E0] dark:bg-white/[0.07] gap-1">
                <div className="h-full rounded-full bg-[#C51E2E]" style={{ width: `${jLedPct}%` }} />
                <div className="h-full rounded-full bg-[#242424] dark:bg-[#E7E3DC]" style={{ width: `${jSpocPct}%` }} />
                <div className="h-full rounded-full bg-[#BDB8AD] dark:bg-white/30" style={{ width: `${jTaskPct}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2">
                <div>
                  <div className="font-sans text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey.spocAssignments}
                  </div>
                  <div className="text-[11px] text-[#777570] dark:text-[#9E9A93]">SPOC Roles</div>
                </div>
                <div>
                  <div className="font-sans text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey.tasksCompleted}
                  </div>
                  <div className="text-[11px] text-[#777570] dark:text-[#9E9A93]">
                    Tasks Approved
                  </div>
                </div>
                <div>
                  <div className="font-sans text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey.squadsJoined}
                  </div>
                  <div className="text-[11px] text-[#777570] dark:text-[#9E9A93]">Squads Joined</div>
                </div>
                <div>
                  <div className="font-sans text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey.certificatesEarned}
                  </div>
                  <div className="text-[11px] text-[#777570] dark:text-[#9E9A93]">Certificates</div>
                </div>
              </div>
            </div>
          </div>

          {/* Contrasting Charcoal Dark Panel (#242424) */}
          <div className="flex-1 rounded-[22px] bg-[#242424] dark:bg-[#111110] p-5 text-[#F4F3EF] shadow-[0_16px_36px_-14px_rgba(0,0,0,0.38)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="m-0 text-[16px] font-medium text-white">
                  Activity &amp; Tasks
                </h2>
                <Link
                  href="/workspace/contributions"
                  className="font-sans text-lg font-light text-white/80 no-underline hover:text-white tabular-nums"
                  title="Open Contributions"
                >
                  {journey.tasksCompleted}/{Math.max(journey.tasksTotal, journey.tasksCompleted)}
                </Link>
              </div>

              {darkPanelFeed.length === 0 ? (
                <p className="m-0 text-xs text-white/60">
                  No open tasks or recent activity in this window.
                </p>
              ) : (
                <div className="space-y-3">
                  {darkPanelFeed.map((row) => (
                    <Link
                      key={row.id}
                      href={row.href}
                      className="flex items-center justify-between gap-2.5 no-underline group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 group-hover:bg-[#C51E2E] transition-colors">
                          {row.done ? (
                            <Sparkles className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white/95 truncate group-hover:text-white">
                            {row.title}
                          </div>
                          <div className="text-[11px] text-white/50 truncate">
                            {row.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          row.done
                            ? 'bg-[#C51E2E] text-white'
                            : 'border border-white/25'
                        }`}
                      >
                        {row.done && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
              <span>{journey.tasksSubmitted > 0 ? `${journey.tasksSubmitted} awaiting approval` : 'All tasks tracked'}</span>
              <Link href="/workspace/contributions" className="text-white/90 font-medium no-underline hover:underline">
                View all →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. COMPACT PROGRESSIVE DISCLOSURE: EVENT HISTORY & ACTIVE DESK PREVIEW ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Compact My Event History Preview */}
        <div className="lg:col-span-7 rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="m-0 text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
              Recent Event History
            </h2>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-[#EAE7E0]/80 dark:bg-[#2A2825] p-0.5">
                {(['all', 'organizing', 'attending'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setHistoryFilter(tab)}
                    className={`rounded-full border-0 px-2.5 py-1 text-[11px] font-medium capitalize transition-all cursor-pointer ${
                      historyFilter === tab
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-transparent text-[#777570] dark:text-[#9E9A93]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <Link href="/workspace/journey" className="text-xs font-medium text-[#C51E2E] no-underline hover:underline">
                All ({eventHistory.length}) →
              </Link>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <p className="m-0 py-4 text-xs text-[#777570] dark:text-[#9E9A93]">
              No event associations recorded in this window.
            </p>
          ) : (
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filteredHistory.slice(0, 4).map((item) => (
                <div key={item.eventId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#EAE7E0] dark:bg-[#2A2825]">
                      {item.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.posterUrl} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">
                          {item.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/workspace/events/${item.eventId}`}
                        className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate no-underline hover:text-[#C51E2E]"
                      >
                        {item.title}
                      </Link>
                      <div className="text-[11px] text-[#777570] dark:text-[#9E9A93] truncate">
                        {formatShortDate(item.startsAt)} · {item.roles.slice(0, 2).join(', ') || 'Participant'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[11px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        item.involvementKind === 'attending'
                          ? 'bg-[#EAE7E0] dark:bg-white/[0.08] text-[#55534E] dark:text-[#D5CEC4]'
                          : 'bg-[#C51E2E]/10 text-[#C51E2E]'
                      }`}
                    >
                      {item.involvementKind === 'both'
                        ? 'Lead & Attended'
                        : item.involvementKind === 'organizing'
                          ? 'Organizing'
                          : 'Attending'}
                    </span>
                    <span className="hidden sm:inline text-[#777570] dark:text-[#9E9A93]">
                      {ATTENDANCE_LABEL[item.attendanceStatus]}
                    </span>
                    {item.certificate && <Award className="h-3.5 w-3.5 text-[#C51E2E]" />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Events Gate Access */}
        <div className="lg:col-span-5 rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1F1E1C] p-5 shadow-[0_8px_28px_-12px_rgba(32,32,32,0.08)]">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="m-0 text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
              {myAssignedActiveEvents.length > 0 ? 'My Active & Live Events' : 'Active Events & Gate Desk'}
            </h2>
            <Link href="/workspace/events" className="text-xs font-medium text-[#C51E2E] no-underline hover:underline">
              All ({totalEventsCount}) →
            </Link>
          </div>

          {prioritizedActiveEvents.length === 0 ? (
            <div className="rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] p-4 text-xs text-[#777570]">
              No live published events right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {prioritizedActiveEvents.slice(0, 3).map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#F4F3EF] dark:bg-[#171615] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/workspace/events/${ev.id}`}
                      className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate no-underline hover:text-[#C51E2E]"
                    >
                      {ev.title}
                    </Link>
                    <div className="text-[11px] text-[#777570] dark:text-[#9E9A93] truncate">
                      {formatShortDate(ev.starts_at)} {ev.venue ? `· ${ev.venue}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/workspace/events/${ev.id}/checkin`}
                      className="rounded-full bg-[#C51E2E] px-2.5 py-1 text-[11px] font-medium text-white no-underline hover:bg-[#A61725]"
                    >
                      Scan QR
                    </Link>
                    <Link
                      href={`/workspace/events/${ev.id}/tasks`}
                      className="rounded-full bg-white dark:bg-[#242321] px-2.5 py-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                    >
                      Tasks
                    </Link>
                    <Link
                      href={`/workspace/events/${ev.id}/registrations`}
                      className="rounded-full bg-white dark:bg-[#242321] px-2.5 py-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline"
                    >
                      Regs
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      </>
      )}
      </div>
    </WorkspaceAmbientShell>
  );
}
