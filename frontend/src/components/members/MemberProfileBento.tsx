'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Layers,
  MapPin,
  Settings,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { MemberProfileSummary } from '../../lib/members/memberProfileData';
import { AcademicYearSelector } from '../workspace/WorkspacePillNav';

interface Props {
  member: MemberProfileSummary;
  isOwnProfile: boolean;
  canViewPrivateDossier?: boolean;
}

const ROLE_LABELS: Record<MemberProfileSummary['role'], string> = {
  director: 'Executive Leadership',
  advisor: 'Advisor',
  core_team: 'Core Team Member',
  participant: 'Community Member',
};

function LinkedInMark({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
    </svg>
  );
}

export function MemberProfileBento({
  member,
  isOwnProfile,
  canViewPrivateDossier = false,
}: Props) {
  const [mobileTab, setMobileTab] = useState<'overview' | 'progress' | 'timeline'>('overview');
  const [openAccordion, setOpenAccordion] = useState<'domain' | 'connect' | 'affiliation' | null>('domain');
  const [copiedLink, setCopiedLink] = useState(false);

  const dossier = canViewPrivateDossier ? member.privateDossier : null;
  const [dossierAy, setDossierAy] = useState<string>('lifetime');
  const [dossierLoading, setDossierLoading] = useState(false);
  const [journeyState, setJourneyState] = useState(dossier?.journey ?? null);
  const [historyState, setHistoryState] = useState(dossier?.eventHistory ?? []);
  const [contribState, setContribState] = useState(dossier?.contributions ?? null);

  const handleDossierAyChange = async (nextAy: string) => {
    if (!canViewPrivateDossier) return;
    setDossierAy(nextAy);
    setDossierLoading(true);
    try {
      const qs = `?userId=${encodeURIComponent(member.id)}&academicYear=${encodeURIComponent(nextAy)}`;
      const [meRes, evRes, contribRes] = await Promise.all([
        fetch(`/api/analytics/me${qs}`),
        fetch(`/api/analytics/me/events${qs}`),
        fetch(`/api/analytics/me/contributions${qs}`),
      ]);
      if (meRes.ok) {
        const j = await meRes.json();
        if (j.journey) setJourneyState(j.journey);
      }
      if (evRes.ok) {
        const e = await evRes.json();
        if (Array.isArray(e.events)) setHistoryState(e.events);
      }
      if (contribRes.ok) setContribState(await contribRes.json());
    } finally {
      setDossierLoading(false);
    }
  };

  const isStaff = member.role !== 'participant';
  const primaryCount = canViewPrivateDossier
    ? isStaff
      ? member.stats.eventsCount
      : member.stats.registrationsCount
    : member.linkedEvents.length;
  const secondaryCount = canViewPrivateDossier
    ? isStaff
      ? member.stats.tasksCompleted
      : member.stats.attendedCount
    : member.stats.tenureMonths;
  const certsCount = member.stats.certsCount;

  const mixTotal = Math.max(1, primaryCount + secondaryCount + certsCount);
  const eventsPct = Math.round((primaryCount / mixTotal) * 100);
  const executionPct = Math.round((secondaryCount / mixTotal) * 100);
  const certsPct = Math.max(0, 100 - eventsPct - executionPct);

  const ringPct = !canViewPrivateDossier
    ? 0
    : isStaff
      ? member.stats.tasksTotal > 0
        ? member.stats.taskRatePct
        : member.stats.eventsCount > 0
          ? 100
          : 0
      : member.stats.registrationsCount > 0
        ? Math.round((member.stats.attendedCount / member.stats.registrationsCount) * 100)
        : 0;

  const maxBar = Math.max(1, ...member.activityBars.map((b) => b.value));
  const peakBar = member.activityBars.find((b) => b.highlight) || member.activityBars[0];

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${member.fullName} · EDC Acropolis`,
          text: `${member.fullName} (${ROLE_LABELS[member.role]}) at EDC Acropolis`,
          url,
        });
        return;
      }
      if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {}
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-3.5 py-5 sm:px-6 sm:py-8 space-y-5">
      {/* Top Breadcrumb + Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Link
            href="/team"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[#C01E30] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>EDC Core Team</span>
          </Link>
          <span>/</span>
          <span className="truncate max-w-[180px] sm:max-w-xs font-medium text-[var(--color-2-mood)]">
            {member.fullName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {member.linkedinUrl && (
            <a
              href={member.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0A66C2] px-3 text-xs font-semibold text-white hover:bg-[#004182] transition-colors"
            >
              <LinkedInMark className="h-3.5 w-3.5" />
              <span>LinkedIn</span>
              <ArrowUpRight className="h-3 w-3 opacity-80" />
            </a>
          )}

          {isOwnProfile && (
            <Link
              href="/account/profile"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </Link>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* MOBILE-FIRST TRANSFORMATION LAYOUT (Matches Reference Strategy)   */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <div className="md:hidden space-y-4">
        {/* 1. Prioritize Identity Hero Card */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-sm">
          <div className="relative h-64 w-full bg-gradient-to-br from-neutral-900 to-neutral-800">
            {member.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.avatarUrl}
                alt={member.fullName}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full border border-[#C01E30]/40 bg-[#C01E30]/20 font-display text-3xl font-bold text-white">
                  {member.fullName.charAt(0)}
                </span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
            />
            <div className="absolute top-3 left-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C01E30] px-2.5 py-1 text-[11px] font-semibold text-white">
                <ShieldCheck className="h-3 w-3" />
                {ROLE_LABELS[member.role]}
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold leading-tight text-white truncate m-0">
                  {member.fullName}
                </h1>
                <p className="text-xs text-white/80 truncate mt-0.5 m-0">
                  {member.designation || member.domain || 'Entrepreneurship Development Cell'}
                </p>
              </div>
              {member.linkedinUrl ? (
                <a
                  href={member.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  <LinkedInMark className="h-3 w-3" />
                  <span>LinkedIn</span>
                </a>
              ) : (
                <span className="shrink-0 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {member.stats.tenureMonths}m tenure
                </span>
              )}
            </div>
          </div>

          {/* 3-Column KPI Strip Right Under Hero */}
          <div className="p-3.5 space-y-3">
            <div
              className="grid gap-2 text-center"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
            >
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-2.5">
                <div className="font-display text-xl font-extrabold text-[var(--color-2-mood)] tabular-nums">
                  {primaryCount}
                </div>
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  {canViewPrivateDossier ? (isStaff ? 'Events Led' : 'Registered') : 'Events'}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-2.5">
                <div className="font-display text-xl font-extrabold text-[#C01E30] tabular-nums">
                  {secondaryCount}
                </div>
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  {canViewPrivateDossier ? (isStaff ? 'Tasks Approved' : 'Attended') : 'Months Tenure'}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-2.5">
                <div className="font-display text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {certsCount}
                </div>
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Credentials
                </div>
              </div>
            </div>

            {/* Segmented Contribution Pill Bar */}
            <div className="flex h-6 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold">
              <div
                className="flex items-center justify-center bg-[var(--color-2-mood)] text-[var(--color-1-mood)]"
                style={{ width: `${Math.max(18, eventsPct)}%` }}
              >
                {eventsPct}%
              </div>
              <div
                className="flex items-center justify-center bg-[#C01E30] text-white"
                style={{ width: `${Math.max(18, executionPct)}%` }}
              >
                {executionPct}%
              </div>
              <div
                className="flex items-center justify-center text-[var(--text-muted)]"
                style={{ width: `${Math.max(18, certsPct)}%` }}
              >
                {certsPct}%
              </div>
            </div>

            {/* 4 Quick Actions Strip */}
            <div
              className="grid gap-2 pt-1"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}
            >
              {member.linkedinUrl ? (
                <a
                  href={member.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 text-[10px] font-semibold text-[var(--color-2-mood)]"
                >
                  <LinkedInMark className="h-4 w-4 text-[#0A66C2]" />
                  <span>LinkedIn</span>
                </a>
              ) : (
                <Link
                  href="/team"
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 text-[10px] font-semibold text-[var(--color-2-mood)]"
                >
                  <Users className="h-4 w-4 text-[#C01E30]" />
                  <span>Core Team</span>
                </Link>
              )}

              <Link
                href="/team"
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 text-[10px] font-semibold text-[var(--color-2-mood)]"
              >
                <Users className="h-4 w-4 text-[#C01E30]" />
                <span>Directory</span>
              </Link>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 px-1 text-[10px] font-semibold text-[var(--color-2-mood)] cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Share2 className="h-4 w-4 text-[var(--text-secondary)]" />
                )}
                <span>{copiedLink ? 'Copied' : 'Share'}</span>
              </button>

              <Link
                href={isOwnProfile ? '/account/profile' : '/events'}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 text-[10px] font-semibold text-[var(--color-2-mood)]"
              >
                {isOwnProfile ? (
                  <>
                    <Settings className="h-4 w-4 text-[#C01E30]" />
                    <span>Edit</span>
                  </>
                ) : (
                  <>
                    <Calendar className="h-4 w-4 text-[#C01E30]" />
                    <span>Events</span>
                  </>
                )}
              </Link>
            </div>
          </div>
        </section>

        {/* 2. Group & Tab Mobile Navigation */}
        <div
          className="grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${canViewPrivateDossier ? 3 : 2}, minmax(0, 1fr))`,
          }}
        >
          {(
            canViewPrivateDossier
              ? ([
                  { id: 'overview', label: 'Overview' },
                  { id: 'progress', label: 'Progress' },
                  { id: 'timeline', label: 'Events & Certs' },
                ] as const)
              : ([
                  { id: 'overview', label: 'Overview' },
                  { id: 'timeline', label: 'Events & Certs' },
                ] as const)
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id)}
              className={`rounded-xl border-none py-2 text-xs font-semibold transition-all cursor-pointer ${
                mobileTab === t.id
                  ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                  : 'bg-transparent text-[var(--text-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 3. Tabbed Mobile Content */}
        {mobileTab === 'overview' && (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-3">
            {member.bio ? (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-line m-0">
                {member.bio}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)] m-0">
                Verified member of Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore.
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[var(--border-hairline)] text-xs">
              {member.domain && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Pillar</span>
                  <span className="font-semibold text-[var(--color-2-mood)]">{member.domain}</span>
                </div>
              )}
              {member.college && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Institution</span>
                  <span className="font-medium text-[var(--color-2-mood)] truncate max-w-[200px]">
                    {member.college}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">SPOC / Coord Roles</span>
                <span className="font-semibold text-[#C01E30] tabular-nums">
                  {member.stats.spocCount + member.stats.coordinatorCount}
                </span>
              </div>
            </div>
          </div>
        )}

        {mobileTab === 'progress' && canViewPrivateDossier && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">Execution Rate</span>
                  <strong className="font-display text-2xl font-bold text-[var(--color-2-mood)]">
                    {ringPct}%
                  </strong>
                </div>
                <span className="rounded-full bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30]">
                  {isStaff
                    ? `${member.stats.tasksCompleted}/${member.stats.tasksTotal} tasks`
                    : `${member.stats.attendedCount}/${member.stats.registrationsCount} attended`}
                </span>
              </div>

              {/* Vertical Activity Bars */}
              <div
                className="grid gap-2 items-end h-28 pt-2"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
              >
                {member.activityBars.map((bar, i) => {
                  const heightPct = bar.value === 0 ? 12 : Math.max(20, Math.round((bar.value / maxBar) * 100));
                  return (
                    <div key={`${bar.label}-${i}`} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <div className="w-2.5 flex-1 flex items-end justify-center">
                        <div
                          className={`w-full rounded-full transition-all ${
                            bar.highlight
                              ? 'bg-[#C01E30]'
                              : bar.value > 0
                                ? 'bg-[var(--color-2-mood)]'
                                : 'bg-[var(--border-strong)]/40'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mobileTab === 'timeline' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#121316] p-4 text-white space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white m-0">
                  Credentials &amp; Events
                </h3>
                <span className="text-xs font-medium text-white/70 tabular-nums">
                  {member.credentials.length + member.linkedEvents.length} items
                </span>
              </div>

              {member.linkedEvents.length === 0 && member.credentials.length === 0 ? (
                <p className="text-xs text-white/65 m-0">
                  Event contributions and issued certificates will appear here as they are verified.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {member.linkedEvents.slice(0, 4).map((ev) => (
                    <Link
                      key={ev.id}
                      href={`/events/${ev.slug}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-white hover:opacity-90"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate text-white m-0">{ev.title}</p>
                        <p className="text-xs text-white/75 m-0">{ev.roleLabel}</p>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-[#C01E30] shrink-0" />
                    </Link>
                  ))}
                  {member.credentials.slice(0, 3).map((cert) => (
                    <div key={cert.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate text-white m-0">{cert.title}</p>
                        {cert.eventTitle && (
                          <p className="text-xs text-white/75 m-0">{cert.eventTitle}</p>
                        )}
                      </div>
                      <Award className="h-4 w-4 text-amber-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* DESKTOP BENTO DASHBOARD (Matches Reference Bento Grid Design)     */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:block space-y-5">
        {/* Top Welcome & Macro Stats Band */}
        <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 shadow-xs space-y-5">
          <div className="flex items-end justify-between gap-6">
            <div className="space-y-1">
              <h1 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[var(--color-2-mood)] m-0">
                {member.fullName}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] m-0">
                {ROLE_LABELS[member.role]}
                {member.designation ? ` · ${member.designation}` : ''}
                {member.domain ? ` · ${member.domain}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-8 shrink-0">
              <div className="text-right">
                <div className="font-display text-3xl font-semibold text-[var(--color-2-mood)] tabular-nums">
                  {primaryCount}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {canViewPrivateDossier ? (isStaff ? 'Events Delivered' : 'Events Registered') : 'Public Events'}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-3xl font-semibold text-[var(--color-2-mood)] tabular-nums">
                  {secondaryCount}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {canViewPrivateDossier ? (isStaff ? 'Tasks Approved' : 'Checked-in') : 'Months Tenure'}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-3xl font-semibold text-[var(--color-2-mood)] tabular-nums">
                  {certsCount}
                </div>
                <div className="text-xs text-[var(--text-muted)]">Credentials</div>
              </div>
            </div>
          </div>

          {canViewPrivateDossier && (
          <div className="grid grid-cols-12 items-center gap-4 text-xs">
            <div className="col-span-5 space-y-1">
              <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                <span>{isStaff ? 'Events & SPOC' : 'Events'}</span>
                <span>{isStaff ? 'Tasks' : 'Attendance'}</span>
              </div>
              <div className="flex h-8 w-full overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-semibold">
                <div
                  className="flex items-center justify-center bg-[var(--color-2-mood)] text-[var(--color-1-mood)]"
                  style={{ width: `${Math.max(20, eventsPct)}%` }}
                >
                  {eventsPct}%
                </div>
                <div
                  className="flex items-center justify-center bg-[#C01E30] text-white"
                  style={{ width: `${Math.max(20, executionPct)}%` }}
                >
                  {executionPct}%
                </div>
              </div>
            </div>

            <div className="col-span-5 space-y-1">
              <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                <span>Execution Consistency</span>
                <span>{ringPct}%</span>
              </div>
              <div className="h-8 w-full overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C01E30]/75 to-[#C01E30]"
                  style={{ width: `${Math.max(12, ringPct)}%` }}
                />
              </div>
            </div>

            <div className="col-span-2 space-y-1">
              <div className="text-[11px] text-[var(--text-muted)]">Tenure</div>
              <div className="flex h-8 items-center justify-center rounded-full border border-[var(--border-strong)] text-xs font-semibold text-[var(--color-2-mood)] tabular-nums">
                {member.stats.tenureMonths} mo
              </div>
            </div>
          </div>
          )}
        </section>

        {/* Main 12-Column Bento Matrix */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          {/* Card 1: Portrait & Role Overlay (4 cols) */}
          <div className={`${canViewPrivateDossier ? 'col-span-4' : 'col-span-6'} relative overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] min-h-[300px] shadow-xs`}>
            {member.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.avatarUrl}
                alt={member.fullName}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-neutral-800">
                <span className="flex h-24 w-24 items-center justify-center rounded-full border border-[#C01E30]/40 bg-[#C01E30]/20 font-display text-4xl font-bold text-white">
                  {member.fullName.charAt(0)}
                </span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
            />
            <div className="relative z-10 flex h-full flex-col justify-end p-5 text-white">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold text-white truncate m-0">
                    {member.fullName}
                  </h2>
                  <p className="text-xs text-white/80 truncate m-0">
                    {member.designation || ROLE_LABELS[member.role]}
                  </p>
                </div>
                {member.linkedinUrl ? (
                  <a
                    href={member.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A66C2] transition-colors"
                  >
                    <LinkedInMark className="h-3.5 w-3.5" />
                    <span>Connect</span>
                  </a>
                ) : (
                  <Link
                    href="/team"
                    className="shrink-0 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Core Team
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Card 2 & Card 3: Weekly Activity & Execution Ring (private dossier only) */}
          {canViewPrivateDossier && (
          <>
          <div className="col-span-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-2-mood)] m-0">Activity</h2>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-bold text-[var(--color-2-mood)] tabular-nums">
                    {member.stats.tasksTotal + member.stats.eventsCount + certsCount}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">total touchpoints</span>
                </div>
              </div>
              <Link
                href="/events"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[#C01E30] hover:text-[#C01E30]"
                title="View events"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-4">
              {peakBar && peakBar.value > 0 && (
                <div className="mb-2 flex justify-end">
                  <span className="rounded-full bg-[#C01E30] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Peak: {peakBar.value} items
                  </span>
                </div>
              )}
              <div
                className="grid gap-3 items-end h-36"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
              >
                {member.activityBars.map((bar, i) => {
                  const pct = bar.value === 0 ? 12 : Math.max(18, Math.round((bar.value / maxBar) * 100));
                  return (
                    <div key={`${bar.label}-${i}`} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="w-2.5 flex-1 flex items-end justify-center">
                        <div
                          className={`w-full rounded-full ${
                            bar.highlight
                              ? 'bg-[#C01E30]'
                              : bar.value > 0
                                ? 'bg-[var(--color-2-mood)]'
                                : 'bg-[var(--border-strong)]/40'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card 3: Execution Ring & Bio Card (4 cols — private dossier only) */}
          <div className="col-span-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-2-mood)] m-0">
                  Execution Score
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 m-0">
                  {isStaff ? 'Task & coordinator delivery' : 'Event attendance rate'}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#C01E30] tabular-nums">{ringPct}%</span>
            </div>

            <div className="my-4 flex items-center justify-center">
              <div
                className="relative flex h-32 w-32 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#C01E30 ${ringPct * 3.6}deg, var(--surface-subtle) 0deg)`,
                }}
              >
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[var(--surface)] border border-[var(--border-hairline)]">
                  <span className="font-display text-2xl font-bold text-[var(--color-2-mood)] tabular-nums">
                    {ringPct}%
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">Readiness</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs border-t border-[var(--border-hairline)] pt-3">
              <span className="text-[var(--text-muted)]">SPOC / Coordinator</span>
              <span className="font-semibold text-[var(--color-2-mood)] tabular-nums">
                {member.stats.spocCount + member.stats.coordinatorCount} roles
              </span>
            </div>
          </div>
          </>
          )}

          {/* Row 2, Col 1: Accordions */}
          <div className={`${canViewPrivateDossier ? 'col-span-4' : 'col-span-6'} rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-xs space-y-2`}>
            {(
              [
                {
                  id: 'domain' as const,
                  icon: Briefcase,
                  title: 'Role & Operating Domain',
                  body: `${ROLE_LABELS[member.role]}${member.domain ? ` — ${member.domain}` : ''}. ${
                    member.bio || 'Active member of EDC Acropolis startup ecosystem.'
                  }`,
                },
                {
                  id: 'connect' as const,
                  icon: Layers,
                  title: 'LinkedIn & Core Team',
                  body: member.linkedinUrl
                    ? `Connected LinkedIn: ${member.linkedinUrl}`
                    : 'Featured inside EDC Acropolis Core Team Roster.',
                },
                {
                  id: 'affiliation' as const,
                  icon: GraduationCap,
                  title: 'Institution & Tenure',
                  body: `${member.college || 'Acropolis Group of Institutions, Indore'} · ${
                    member.stats.tenureMonths
                  } months active.`,
                },
              ]
            ).map((sec) => {
              const Icon = sec.icon;
              const expanded = openAccordion === sec.id;
              return (
                <div
                  key={sec.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(expanded ? null : sec.id)}
                    className="flex w-full items-center justify-between gap-2 border-none bg-transparent p-0 text-left text-xs font-semibold text-[var(--color-2-mood)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-[#C01E30]" />
                      {sec.title}
                    </span>
                    {expanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    )}
                  </button>
                  {expanded && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)] m-0 break-words">
                      {sec.body}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Row 2, Col 2: Event Involvement Lanes */}
          <div className={`${canViewPrivateDossier ? 'col-span-4' : 'col-span-6'} rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-xs flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[var(--color-2-mood)] m-0">
                Event Involvement
              </h2>
              <Link href="/events" className="text-xs font-semibold text-[#C01E30] hover:underline">
                All events →
              </Link>
            </div>

            {member.linkedEvents.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] p-6 text-center">
                <Calendar className="h-6 w-6 text-[var(--text-muted)] opacity-50" />
                <p className="mt-2 text-xs text-[var(--text-muted)] m-0">
                  Public event leadership roles will populate here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {member.linkedEvents.slice(0, 4).map((ev, i) => (
                  <Link
                    key={ev.id}
                    href={`/events/${ev.slug}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                      i === 0
                        ? 'border-[#C01E30]/30 bg-[#C01E30]/[0.06]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-2-mood)] truncate m-0">
                        {ev.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate m-0">
                        {ev.roleLabel}
                        {ev.venue ? ` · ${ev.venue}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                      {ev.starts_at
                        ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : 'TBA'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Row 2, Col 3: Obsidian Dark Credentials Block */}
          <div className={`${canViewPrivateDossier ? 'col-span-4' : 'col-span-6'} rounded-3xl border border-white/10 bg-[#121316] p-5 text-white shadow-sm flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white m-0">Verified Credentials</h2>
              <span className="text-sm font-semibold text-white/80 tabular-nums">
                {member.credentials.length}/{Math.max(member.credentials.length, 3)}
              </span>
            </div>

            {member.credentials.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center">
                <Award className="h-6 w-6 text-[#C01E30]" />
                <p className="mt-2 text-xs text-white/70 m-0">
                  No issued certificates linked yet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {member.credentials.slice(0, 4).map((cert) => (
                  <div key={cert.id} className="flex items-center justify-between gap-2.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-amber-400">
                        <Award className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate m-0">{cert.title}</p>
                        <p className="text-xs text-white/70 truncate m-0">
                          {cert.eventTitle ||
                            new Date(cert.issued_at).toLocaleDateString('en-IN', {
                              month: 'short',
                              year: 'numeric',
                            })}
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C01E30]" />
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/70">
              <span>Interconnected with EDC Core Team</span>
              <Link href="/team" className="font-semibold text-white hover:text-[#E67C87]">
                Roster →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* AUTHORIZED PRIVATE MEMBER DOSSIER (Self, Advisor, Director MFA)    */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {canViewPrivateDossier && dossier && journeyState && contribState && (
        <section className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-gradient-to-b from-[#FFFFFF] to-[#F7F2EA] dark:from-[#1E1C1A] dark:to-[#171513] p-5 sm:p-6 shadow-[0_12px_36px_-14px_rgba(24,20,16,0.1)] space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C51E2E] mb-1">
                Private Member Dossier · {dossier.membershipStatus}
              </div>
              <h2 className="m-0 font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                Contribution, Attendance &amp; Tenure Record
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-[#787067] dark:text-[#9D948B]">
                Preserves lifetime and academic-year history across team transitions and tenure changes
              </p>
            </div>

            <AcademicYearSelector
              value={dossierAy}
              onChange={handleDossierAyChange}
              years={dossier.academicYears}
              currentCode={dossier.currentAcademicYearCode}
              loading={dossierLoading}
            />
          </div>

          {/* 7 Dossier Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Events Attended', val: journeyState.eventsAttended === null ? 'Pending' : journeyState.eventsAttended },
              { label: 'Attendance Rate', val: journeyState.attendanceRatePct === null ? 'Not recorded' : `${journeyState.attendanceRatePct}%` },
              { label: 'Events Led', val: journeyState.eventsLed, accent: true },
              { label: 'SPOC Assignments', val: journeyState.spocAssignments },
              { label: 'Tasks Approved', val: journeyState.tasksCompleted },
              { label: 'Squads Joined', val: journeyState.squadsJoined },
              { label: 'Certificates', val: journeyState.certificatesEarned },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-black/[0.05] dark:border-white/[0.08] bg-white/90 dark:bg-[#151412] p-3"
              >
                <div className="text-[11px] text-[#787067] dark:text-[#9D948B]">{stat.label}</div>
                <div className={`mt-1 font-display text-lg font-bold tabular-nums ${stat.accent ? 'text-[#C51E2E]' : 'text-[#1C1917] dark:text-[#FAF7F2]'}`}>
                  {stat.val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Operational Team & Tenure History */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/85 dark:bg-[#151412] p-4 space-y-3">
                <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                  Operational Team History
                </h3>
                {contribState.squadHistory.length === 0 ? (
                  <p className="m-0 text-xs text-[#787067]">No operational squad assignments in this window.</p>
                ) : (
                  <div className="space-y-2">
                    {contribState.squadHistory.map((sq) => (
                      <div key={sq.teamCode} className="flex items-center justify-between text-xs rounded-xl bg-[#FAF7F2] dark:bg-[#1E1C1A] px-3 py-2">
                        <div>
                          <span className="font-bold text-[#C51E2E] mr-2">{sq.teamCode}</span>
                          <span className="font-medium text-[#1C1917] dark:text-[#FAF7F2]">{sq.teamName}</span>
                        </div>
                        <span className="text-[11px] text-[#787067] tabular-nums">
                          {sq.eventsCount} ev · {sq.isCurrentlyActive ? 'Active' : 'Past'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/85 dark:bg-[#151412] p-4 space-y-3">
                <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                  Membership &amp; Tenure History
                </h3>
                {dossier.tenureHistory.length === 0 ? (
                  <p className="m-0 text-xs text-[#787067]">No recorded tenure changes.</p>
                ) : (
                  <div className="space-y-2">
                    {dossier.tenureHistory.map((ten, idx) => (
                      <div key={`${ten.role}-${idx}`} className="flex items-center justify-between text-xs rounded-xl bg-[#FAF7F2] dark:bg-[#1E1C1A] px-3 py-2">
                        <span className="font-semibold capitalize text-[#1C1917] dark:text-[#FAF7F2]">
                          {ten.role.replace('_', ' ')} ({ten.status})
                        </span>
                        <span className="text-[11px] text-[#787067] tabular-nums">
                          {ten.effectiveFrom ?? '—'} → {ten.effectiveUntil ?? 'Present'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Event History & Contribution Timeline */}
            <div className="lg:col-span-7 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/85 dark:bg-[#151412] p-4 space-y-3">
              <h3 className="m-0 font-display text-sm font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                Event Participation &amp; Leadership History ({historyState.length})
              </h3>
              {historyState.length === 0 ? (
                <p className="m-0 text-xs text-[#787067]">No event history recorded in this window.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {historyState.map((ev) => (
                    <div
                      key={ev.eventId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1C1A] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className="rounded-full bg-[#C51E2E]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#C51E2E]">
                            {ev.involvementKind === 'both'
                              ? 'Organizing & Attending'
                              : ev.involvementKind === 'organizing'
                                ? 'Organizing'
                                : 'Attending'}
                          </span>
                          <span className="text-[10px] text-[#787067]">
                            {ev.roles.join(' · ')}
                          </span>
                        </div>
                        <div className="font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                          {ev.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-[#787067]">
                        <span className="capitalize">{ev.attendanceStatus.replace('_', ' ')}</span>
                        {ev.tasksAssigned > 0 && (
                          <span>· {ev.tasksApproved}/{ev.tasksAssigned} approved</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
