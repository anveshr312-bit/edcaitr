'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Briefcase,
  Building2,
  Cake,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  IdCard,
  Layers,
  Loader2,
  Phone,
  Save,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { MemberProfileSummary } from '../../../lib/members/memberProfileData';
import type { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';

type MemberHeaderContext = Awaited<ReturnType<typeof getMemberHeaderContext>>;
import { createClient } from '../../../lib/supabase/client';
import ImageUploadField from '../../../components/ImageUploadField';
import { SmoothInput } from '../../../components/ui/SmoothInput';
import { DeleteAccountButton } from '../../../components/account/DeleteAccountButton';
import { PasswordSetupCard } from '../../../components/account/PasswordSetupCard';
import { SignOutButton } from '../../account/dashboard/SignOutButton';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

interface EditableProfile {
  full_name: string;
  phone: string;
  bio: string;
  designation: string;
  linkedin_url: string;
  avatar_ref: string;
  college: string;
  enrollment_no: string;
  branch: string;
  year_of_study: string;
  is_public: boolean;
  hide_from_directory: boolean;
  domain: string | null;
  date_of_birth: string;
}

const DOMAIN_NAMES: Record<string, string> = {
  research_digital: 'Research & Digital Communications',
  programs_experiences: 'Programs & Experiences',
  partnerships_ecosystem: 'Partnerships & Ecosystem Relations',
};

const ROLE_LABELS: Record<string, string> = {
  director: 'Director · Executive Council',
  advisor: 'Advisor',
  core_team: 'Core Team Member',
  participant: 'Community Member',
};

function formatDate(iso: string | null) {
  if (!iso) return 'Present';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function WorkspaceProfileClient({
  userId,
  userEmail,
  userRole,
  canManageDisplay,
  identity,
  member,
  initialEditable,
}: {
  userId: string;
  userEmail: string | null;
  userRole: string;
  canManageDisplay: boolean;
  identity: MemberHeaderContext;
  member: MemberProfileSummary;
  initialEditable: EditableProfile;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'edit' ? 'edit' : 'overview';

  const [supabase] = useState(() => createClient());
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'edit'>(initialTab);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'organizing' | 'attending'>('all');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'edit') setActiveTab('edit');
    else if (tabParam === 'history') setActiveTab('history');
  }, [searchParams]);
  const [copiedLink, setCopiedLink] = useState(false);

  const dossier = member.privateDossier;
  const [academicYear, setAcademicYear] = useState('lifetime');
  const [ayLoading, setAyLoading] = useState(false);
  const [journey, setJourney] = useState(dossier?.journey ?? null);
  const [eventHistory, setEventHistory] = useState(dossier?.eventHistory ?? []);
  const [contributions, setContributions] = useState(dossier?.contributions ?? null);

  // Edit profile form state
  const [form, setForm] = useState<EditableProfile>(initialEditable);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const handleAyChange = async (nextAy: string) => {
    setAcademicYear(nextAy);
    setAyLoading(true);
    try {
      const qs = `?academicYear=${encodeURIComponent(nextAy)}`;
      const [meRes, evRes, contribRes] = await Promise.all([
        fetch(`/api/analytics/me${qs}`),
        fetch(`/api/analytics/me/events${qs}`),
        fetch(`/api/analytics/me/contributions${qs}`),
      ]);
      if (meRes.ok) {
        const j = await meRes.json();
        if (j.journey) setJourney(j.journey);
      }
      if (evRes.ok) {
        const e = await evRes.json();
        if (Array.isArray(e.events)) setEventHistory(e.events);
      }
      if (contribRes.ok) setContributions(await contribRes.json());
    } finally {
      setAyLoading(false);
    }
  };

  const handleShareProfile = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/members/${userId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const field = (key: keyof EditableProfile) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (saveMsg) setSaveMsg(null);
  };

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setSaveMsg(null);

    try {
      if (form.linkedin_url && !/^https?:\/\//i.test(form.linkedin_url)) {
        throw new Error('LinkedIn URL must start with https://');
      }

      const payload: Record<string, unknown> = {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        bio: form.bio.trim() || null,
        linkedin_url: form.linkedin_url.trim() || null,
        avatar_ref: form.avatar_ref.trim() || null,
        college: form.college.trim() || null,
        enrollment_no: form.enrollment_no.trim() || null,
        branch: form.branch.trim() || null,
        year_of_study: form.year_of_study.trim() || null,
        ...(form.date_of_birth ? { date_of_birth: form.date_of_birth } : {}),
      };

      if (canManageDisplay) {
        payload.designation = form.designation.trim() || null;
        payload.is_public = form.is_public;
      }

      if (userRole === 'core_team') {
        payload.domain = form.domain || null;
      }

      if (['advisor', 'director'].includes(userRole)) {
        payload.hide_from_directory = form.hide_from_directory;
      }

      const { error } = await supabase
        .from('profiles')
        .upsert({ id: userId, ...payload }, { onConflict: 'id' });

      if (error) throw error;
      setSaveMsg({ text: 'Profile saved and synced across Workspace.' });
      router.refresh();
    } catch (err) {
      setSaveMsg({
        text: err instanceof Error ? err.message : 'Failed to save profile.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const ratePct = journey?.attendanceRatePct ?? null;
  const ringCircumference = 2 * Math.PI * 44;
  const ringOffset =
    ratePct === null ? ringCircumference : ringCircumference - (Math.min(100, ratePct) / 100) * ringCircumference;

  const filteredHistory = eventHistory.filter((ev) => {
    if (historyFilter === 'all') return true;
    if (historyFilter === 'organizing') return ev.involvementKind === 'organizing' || ev.involvementKind === 'both';
    return ev.involvementKind === 'attending' || ev.involvementKind === 'both';
  });

  const displayName = form.full_name || member.fullName;
  const domainLabel = form.domain
    ? DOMAIN_NAMES[form.domain] ?? form.domain
    : member.designation || ROLE_LABELS[userRole] || 'Core Operations';

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={userId}
        fullName={displayName}
        avatarUrl={identity.avatarUrl}
        academicYear={academicYear}
        onAcademicYearChange={handleAyChange}
        academicYears={dossier?.academicYears}
        currentAcademicYearCode={dossier?.currentAcademicYearCode}
        academicYearLoading={ayLoading}
      />

      {/* Open Profile Identity Header + Mode Tabs */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between pt-1">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777570] dark:text-[#A39E96] mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#202020] dark:text-[#F4F3EF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C51E2E]" />
              {ROLE_LABELS[userRole] ?? 'Core Team'}
            </span>
            <span>·</span>
            <span>{domainLabel}</span>
            {userEmail && (
              <>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">{userEmail}</span>
              </>
            )}
          </div>
          <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.08] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
            {displayName}
          </h1>
        </div>

        {/* Mode Switcher Pills + Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full bg-[#EAE7E0] dark:bg-[#262421] p-1">
            {(
              [
                { id: 'overview', label: 'Dossier' },
                { id: 'history', label: `History (${eventHistory.length})` },
                { id: 'edit', label: 'Edit Profile' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`m-0 border-0 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                    : 'bg-transparent text-[#777570] dark:text-[#A39E96] hover:text-[#202020]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleShareProfile}
            className="m-0 border border-black/[0.08] dark:border-white/[0.1] inline-flex items-center gap-1.5 rounded-full bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer hover:border-black/20"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'Copied' : 'Share'}</span>
          </button>

          <SignOutButton className="m-0 border border-black/[0.08] dark:border-white/[0.1] rounded-full bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-2 text-xs font-medium !text-[#C51E2E] hover:bg-[#C51E2E]/10" />
        </div>
      </section>

      {/* ════ TAB 1: UNIFIED MEMBER DOSSIER (CREXTIO BENTO) ════ */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 4 Cols: Portrait Card + Personal Details */}
          <div className="lg:col-span-4 space-y-4">
            <div className="group relative h-[280px] sm:h-[300px] w-full overflow-hidden rounded-[22px] bg-[#242424] shadow-[0_14px_34px_-16px_rgba(20,20,20,0.28)]">
              {member.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2C2A27] via-[#242424] to-[#171615] pb-12">
                  <span className="font-display text-6xl font-light text-white/30">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
              />

              <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2 text-white">
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-white/15 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/90 mb-1.5">
                    {dossier?.membershipStatus ?? 'Approved'} · Since {formatDate(member.effectiveFrom)}
                  </span>
                  <div className="font-display text-[19px] font-medium leading-tight truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-white/75 truncate">
                    {form.designation || ROLE_LABELS[userRole]}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className="m-0 border border-white/25 shrink-0 inline-flex items-center gap-1 rounded-full bg-black/40 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-white hover:bg-[#C51E2E] hover:border-[#C51E2E] cursor-pointer transition-colors"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>
            </div>

            {/* Identity & Contact Credentials Card */}
            <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-3">
              <h2 className="m-0 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                Verified Credentials
              </h2>
              {form.bio && (
                <p className="m-0 text-xs leading-relaxed text-[#777570] dark:text-[#A39E96]">
                  {form.bio}
                </p>
              )}

              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5">
                  <span className="text-[#777570] inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" /> Domain
                  </span>
                  <span className="font-medium text-[#202020] dark:text-[#F4F3EF] text-right truncate max-w-[190px]">
                    {domainLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5">
                  <span className="text-[#777570] inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> Institution
                  </span>
                  <span className="font-medium text-[#202020] dark:text-[#F4F3EF] text-right truncate max-w-[190px]">
                    {form.college || 'Acropolis Institute, Indore'}
                  </span>
                </div>
                {form.enrollment_no && (
                  <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5">
                    <span className="text-[#777570] inline-flex items-center gap-1.5">
                      <IdCard className="h-3.5 w-3.5" /> Enrollment
                    </span>
                    <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {form.enrollment_no}
                    </span>
                  </div>
                )}
                {form.phone && (
                  <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5">
                    <span className="text-[#777570] inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" /> Phone
                    </span>
                    <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {form.phone}
                    </span>
                  </div>
                )}
                {form.date_of_birth && (
                  <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5">
                    <span className="text-[#777570] inline-flex items-center gap-1.5">
                      <Cake className="h-3.5 w-3.5 text-[#C51E2E]" /> Birthday
                    </span>
                    <span className="font-medium text-[#202020] dark:text-[#F4F3EF]">
                      {new Date(`${form.date_of_birth}T00:00:00`).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                      })}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {form.linkedin_url && (
                  <a
                    href={form.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1.5 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#242424] hover:text-white transition-colors"
                  >
                    <span>LinkedIn</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Link
                  href="/account/mfa"
                  className="inline-flex items-center gap-1 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1.5 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:bg-[#242424] hover:text-white transition-colors"
                >
                  <ShieldCheck className="h-3 w-3 text-[#C51E2E]" />
                  <span>Security &amp; 2FA</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Center 4 Cols: Personal Journey Stats + Attendance Ring + Certificates */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                    Personal Journey
                  </h2>
                  <p className="m-0 text-[11px] text-[#777570] dark:text-[#A39E96]">
                    {journey?.academicYearLabel ?? 'Lifetime'}
                  </p>
                </div>
                <Link
                  href="/workspace/journey"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] text-[#202020] dark:text-[#F4F3EF] hover:bg-[#C51E2E] hover:text-white transition-colors no-underline"
                  title="Expand Journey View"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Dotted Circular Attendance Ring */}
              <div className="flex items-center gap-4 rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-4">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                  <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeDasharray="2 5"
                      className="text-black/15 dark:text-white/15"
                    />
                    {ratePct !== null && (
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        stroke="#C51E2E"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-lg font-medium tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                      {ratePct === null ? '—' : `${ratePct}%`}
                    </span>
                    <span className="text-[9px] text-[#777570]">Attendance</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 flex-1">
                  <div>
                    <div className="font-display text-xl font-light text-[#C51E2E] tabular-nums">
                      {journey?.eventsLed ?? 0}
                    </div>
                    <div className="text-[10px] text-[#777570]">Events Led</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {journey?.eventsAttended ?? '—'}
                    </div>
                    <div className="text-[10px] text-[#777570]">Attended</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {journey?.spocAssignments ?? 0}
                    </div>
                    <div className="text-[10px] text-[#777570]">SPOC Roles</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                      {journey?.tasksCompleted ?? 0}
                    </div>
                    <div className="text-[10px] text-[#777570]">Tasks Done</div>
                  </div>
                </div>
              </div>

              {/* Squads & Certificates Row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3.5">
                  <div className="text-[11px] text-[#777570]">Squads Joined</div>
                  <div className="mt-1 font-display text-2xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey?.squadsJoined ?? 0}
                  </div>
                </div>
                <div className="rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3.5">
                  <div className="text-[11px] text-[#777570]">Certificates</div>
                  <div className="mt-1 font-display text-2xl font-light text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                    {journey?.certificatesEarned ?? member.stats.certsCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Issued Credentials */}
            <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="m-0 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Issued Credentials
                </h2>
                <Award className="h-4 w-4 text-[#C51E2E]" />
              </div>
              {member.credentials.length === 0 ? (
                <p className="m-0 text-xs text-[#777570]">No certificates issued yet.</p>
              ) : (
                <div className="space-y-2">
                  {member.credentials.slice(0, 4).map((cred) => (
                    <div
                      key={cred.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                          {cred.title}
                        </div>
                        {cred.eventTitle && (
                          <div className="text-[10px] text-[#777570] truncate">{cred.eventTitle}</div>
                        )}
                      </div>
                      <span className="text-[10px] text-[#777570] shrink-0 tabular-nums">
                        {formatDate(cred.issued_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Contrasting Dark Activity & Tenure History Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[22px] bg-[#242424] dark:bg-[#1A1917] text-[#FCFBF8] p-5 shadow-[0_18px_40px_-18px_rgba(20,20,20,0.45)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="m-0 font-display text-[17px] font-medium text-[#FCFBF8]">
                    Recent Activity
                  </h2>
                  <p className="m-0 text-[11px] text-white/55">Latest verified milestones</p>
                </div>
                <Link
                  href="/workspace/contributions"
                  className="text-xs font-medium text-[#F3B0B7] hover:underline no-underline"
                >
                  View all →
                </Link>
              </div>

              {(contributions?.recentActivity ?? []).length === 0 ? (
                <p className="m-0 py-4 text-xs text-white/55">No recent activity in this window.</p>
              ) : (
                <div className="divide-y divide-white/[0.08]">
                  {(contributions?.recentActivity ?? []).slice(0, 6).map((act) => (
                    <Link
                      key={act.id}
                      href={act.href}
                      className="flex items-start justify-between gap-3 py-2.5 no-underline hover:opacity-85 transition-opacity"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#FCFBF8] truncate">{act.title}</div>
                        <div className="text-[11px] text-white/55 truncate">{act.detail}</div>
                      </div>
                      <span className="text-[10px] text-white/50 shrink-0 tabular-nums pt-0.5">
                        {new Date(act.timestamp).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Tenure Timeline */}
            {dossier && dossier.tenureHistory.length > 0 && (
              <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-3">
                <h2 className="m-0 font-display text-[16px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Tenure History
                </h2>
                <div className="space-y-2">
                  {dossier.tenureHistory.map((t, idx) => (
                    <div
                      key={`${t.role}-${idx}`}
                      className="flex items-center justify-between rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2 text-xs"
                    >
                      <span className="font-medium capitalize text-[#202020] dark:text-[#F4F3EF]">
                        {t.role.replace('_', ' ')} · {t.status}
                      </span>
                      <span className="text-[11px] text-[#777570] tabular-nums">
                        {formatDate(t.effectiveFrom)} – {formatDate(t.effectiveUntil)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════ TAB 2: COMPLETE EVENT HISTORY & SQUADS ════ */}
      {activeTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-8 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 font-display text-[18px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                Event Participation History
              </h2>
              <div className="inline-flex rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] p-1">
                {(['all', 'organizing', 'attending'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setHistoryFilter(f)}
                    className={`m-0 border-0 rounded-full px-3 py-1 text-xs font-medium capitalize cursor-pointer ${
                      historyFilter === f
                        ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-transparent text-[#777570]'
                    }`}
                  >
                    {f === 'all' ? `All (${eventHistory.length})` : f}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-8 text-center text-xs text-[#777570]">
                No recorded events in this academic year window.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredHistory.map((ev) => (
                  <Link
                    key={ev.eventId}
                    href={`/workspace/events/${ev.eventId}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-4 hover:bg-[#EAE7E0]/80 dark:hover:bg-[#242320] transition-colors no-underline"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#C51E2E]">
                          {ev.involvementKind === 'both'
                            ? 'Organizing & Attending'
                            : ev.involvementKind === 'organizing'
                              ? 'Organizing'
                              : 'Attending'}
                        </span>
                        <span className="text-[11px] text-[#777570]">
                          {formatDate(ev.startsAt)} {ev.venue ? `· ${ev.venue}` : ''}
                        </span>
                      </div>
                      <div className="font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                        {ev.title}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {ev.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded-full bg-[#FCFBF8] dark:bg-[#242320] px-2 py-0.5 text-[10px] text-[#4C4943] dark:text-[#D5D1C9]"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-left sm:text-right text-[11px] text-[#777570] shrink-0">
                      <div className="font-medium capitalize text-[#202020] dark:text-[#F4F3EF]">
                        {ev.attendanceStatus.replace('_', ' ')}
                      </div>
                      {ev.tasksAssigned > 0 && (
                        <div className="tabular-nums">
                          {ev.tasksApproved}/{ev.tasksAssigned} tasks approved
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-4 rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                Operational Squads
              </h2>
              <Users className="h-4 w-4 text-[#C51E2E]" />
            </div>

            {(contributions?.squadHistory ?? []).length === 0 ? (
              <p className="m-0 text-xs text-[#777570]">No squad assignments recorded.</p>
            ) : (
              <div className="space-y-2">
                {(contributions?.squadHistory ?? []).map((sq) => (
                  <div
                    key={sq.teamCode}
                    className="rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3.5"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="rounded-full bg-[#C51E2E]/10 px-2 py-0.5 font-semibold text-[#C51E2E]">
                        {sq.teamCode}
                      </span>
                      <span className="text-[#777570]">{sq.isCurrentlyActive ? 'Active' : 'Archived'}</span>
                    </div>
                    <div className="mt-1.5 font-display text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                      {sq.teamName}
                    </div>
                    <div className="text-[11px] text-[#777570]">
                      {sq.eventsCount} event(s) · {sq.coordinatorEventsCount} as Coordinator
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ════ TAB 3: INLINE PROFILE EDITOR ════ */}
      {activeTab === 'edit' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveProfile} className="!max-w-none w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 Cols: Basic Details */}
            <div className="lg:col-span-7 space-y-5">
              <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-7 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-5">
                <h2 className="m-0 font-display text-[18px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Basic Details
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Full Name
                    </label>
                    <SmoothInput
                      required
                      maxLength={120}
                      value={form.full_name}
                      onChange={field('full_name')}
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Phone Number
                    </label>
                    <SmoothInput
                      type="tel"
                      maxLength={24}
                      value={form.phone}
                      onChange={field('phone')}
                      placeholder="+91 98..."
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Date of Birth
                    </label>
                    <SmoothInput
                      type="date"
                      value={form.date_of_birth}
                      onChange={field('date_of_birth')}
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      College / Institution
                    </label>
                    <SmoothInput
                      maxLength={160}
                      value={form.college}
                      onChange={field('college')}
                      placeholder="Acropolis Institute, Indore"
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Enrollment Number <span className="font-normal text-[#777570]">(optional)</span>
                    </label>
                    <SmoothInput
                      maxLength={60}
                      value={form.enrollment_no}
                      onChange={field('enrollment_no')}
                      placeholder="0827CS23..."
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Branch
                    </label>
                    <SmoothInput
                      maxLength={80}
                      list="workspace-branch-options"
                      value={form.branch}
                      onChange={field('branch')}
                      placeholder="e.g. CSE, IT, AIML, ECE"
                      wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                    />
                    <datalist id="workspace-branch-options">
                      <option value="CSE" />
                      <option value="IT" />
                      <option value="AIML" />
                      <option value="DS" />
                      <option value="CSIT" />
                      <option value="CY" />
                      <option value="ECE" />
                      <option value="ME" />
                      <option value="CE" />
                      <option value="MBA" />
                      <option value="BBA" />
                      <option value="B.Com" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                      Year
                    </label>
                    <select
                      value={form.year_of_study}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, year_of_study: e.target.value }));
                        if (saveMsg) setSaveMsg(null);
                      }}
                      className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3.5 py-2.5 text-sm focus:border-[#C51E2E] focus:outline-none"
                    >
                      <option value="">Select year</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="Alumni / Graduate">Alumni / Graduate</option>
                      <option value="Faculty / Other">Faculty / Other</option>
                    </select>
                  </div>

                  {userRole === 'core_team' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                        Operating Domain
                      </label>
                      <select
                        value={form.domain ?? ''}
                        onChange={(e) => setForm((prev) => ({ ...prev, domain: e.target.value || null }))}
                        className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3.5 py-2.5 text-sm focus:border-[#C51E2E] focus:outline-none"
                      >
                        <option value="">Select Operating Domain…</option>
                        <option value="research_digital">Research &amp; Digital Communications</option>
                        <option value="programs_experiences">Programs &amp; Experiences</option>
                        <option value="partnerships_ecosystem">Partnerships &amp; Ecosystem Relations</option>
                      </select>
                    </div>
                  )}

                  {canManageDisplay && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                        Official Designation
                      </label>
                      <SmoothInput
                        maxLength={100}
                        value={form.designation}
                        onChange={field('designation')}
                        placeholder="e.g. Advisor, Convener, Tech Lead"
                        wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                      />
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Right 5 Cols: Bio, LinkedIn, Portrait & Visibility */}
            <div className="lg:col-span-5 space-y-5">
              <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-7 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
                <h2 className="m-0 font-display text-[18px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                  Bio, LinkedIn &amp; Photo
                </h2>

                <ImageUploadField
                  label="Profile Photograph"
                  folder="avatars"
                  value={form.avatar_ref ?? ''}
                  onChange={(val) => setForm((prev) => ({ ...prev, avatar_ref: val }))}
                />

                <div>
                  <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                    LinkedIn URL
                  </label>
                  <SmoothInput
                    type="url"
                    maxLength={300}
                    value={form.linkedin_url}
                    onChange={field('linkedin_url')}
                    placeholder="https://linkedin.com/in/..."
                    wrapperClassName="bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">Short Bio</label>
                    <span className="text-[11px] text-[#777570] tabular-nums">{form.bio.length} / 500</span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.bio}
                    onChange={field('bio')}
                    placeholder="Domain experience, startup focus, or cell role…"
                    className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3.5 py-2.5 text-xs focus:border-[#C51E2E] focus:outline-none resize-y"
                  />
                </div>

                {['advisor', 'director'].includes(userRole) && (
                  <label className="flex items-start gap-2.5 rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.hide_from_directory}
                      onChange={(e) => setForm((prev) => ({ ...prev, hide_from_directory: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 accent-[#C51E2E]"
                    />
                    <div>
                      <span className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">
                        Hide my name from Core Team &amp; Anchors pages
                      </span>
                      <p className="m-0 mt-0.5 text-[11px] text-[#777570]">
                        When enabled, your name and card are hidden from /team and /workspace/team.
                      </p>
                    </div>
                  </label>
                )}

                {canManageDisplay && (
                  <label className="flex items-start gap-2.5 rounded-[14px] bg-[#F4F3EF] dark:bg-[#171614] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_public}
                      onChange={(e) => setForm((prev) => ({ ...prev, is_public: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 accent-[#C51E2E]"
                    />
                    <div>
                      <span className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">
                        Publish to Public Team Directory
                      </span>
                      <p className="m-0 mt-0.5 text-[11px] text-[#777570]">
                        Visible on /team and external profile cards
                      </p>
                    </div>
                  </label>
                )}

                {saveMsg && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 rounded-[14px] px-3.5 py-2.5 text-xs font-medium ${
                      saveMsg.isError
                        ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {saveMsg.isError ? (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    )}
                    <span>{saveMsg.text}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="m-0 border-0 inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-5 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-55"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </section>
            </div>
          </form>

          {/* Account & Security */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <PasswordSetupCard variant="workspace" />
            </div>
            <div className="lg:col-span-5">
              <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between gap-4">
                <div>
                  <h3 className="m-0 text-sm font-semibold text-[#202020] dark:text-[#F4F3EF]">
                    Delete Account
                  </h3>
                  <p className="m-0 mt-1 text-xs text-[#777570] dark:text-[#A39E96]">
                    Permanently remove your profile and access.
                  </p>
                </div>
                <DeleteAccountButton />
              </section>
            </div>
          </div>
        </div>
      )}
    </WorkspaceAmbientShell>
  );
}
