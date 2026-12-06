'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MoreVertical,
  Search,
  ShieldCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export interface WorkspaceTeamMember {
  id: string;
  userId: string;
  role: 'director' | 'advisor' | 'core_team';
  status: string;
  effectiveFrom: string | null;
  fullName: string;
  designation: string | null;
  domain: string | null;
  college: string | null;
  linkedinUrl: string | null;
  avatarUrl: string | null;
  eventsCount: number;
  squadsCount: number;
}

const DOMAIN_LABELS: Record<string, string> = {
  research_digital: 'Research & Digital',
  programs_experiences: 'Programs & Experiences',
  partnerships_ecosystem: 'Partnerships & Ecosystem',
};

const ROLE_LABELS: Record<WorkspaceTeamMember['role'], string> = {
  director: 'Director',
  advisor: 'Advisor',
  core_team: 'Core Team',
};

function formatJoinDate(iso: string | null): string {
  if (!iso) return 'Active tenure';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Active tenure';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function WorkspaceTeamClient({
  members: initialMembers,
  currentUser,
  pendingApplicationsCount,
}: {
  members: WorkspaceTeamMember[];
  currentUser: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    role: string;
  };
  pendingApplicationsCount: number;
}) {
  const [members, setMembers] = useState<WorkspaceTeamMember[]>(initialMembers);
  const [roleFilter, setRoleFilter] = useState<'all' | 'director' | 'advisor' | 'core_team'>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Governance modal state (Advisor promote / Director tenure)
  const [govMember, setGovMember] = useState<WorkspaceTeamMember | null>(null);
  const [govAction, setGovAction] = useState<'nominate' | 'departed' | 'suspended'>('nominate');
  const [govNote, setGovNote] = useState('');
  const [govBusy, setGovBusy] = useState(false);
  const [govMsg, setGovMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const isDirector = currentUser.role === 'director';
  const isLeader = currentUser.role === 'advisor' || currentUser.role === 'director';

  const counts = useMemo(() => {
    let directors = 0;
    let advisors = 0;
    let core = 0;
    for (const m of members) {
      if (m.role === 'director') directors++;
      else if (m.role === 'advisor') advisors++;
      else core++;
    }
    return { total: members.length, directors, advisors, core };
  }, [members]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (domainFilter !== 'all' && (m.domain || 'unassigned') !== domainFilter) return false;
      if (!q) return true;
      const domLabel = (m.domain ? DOMAIN_LABELS[m.domain] : '') || '';
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.designation ?? '').toLowerCase().includes(q) ||
        domLabel.toLowerCase().includes(q) ||
        ROLE_LABELS[m.role].toLowerCase().includes(q)
      );
    });
  }, [members, roleFilter, domainFilter, searchQuery]);

  const openGovernance = (member: WorkspaceTeamMember, action: 'nominate' | 'departed' | 'suspended') => {
    setOpenMenuId(null);
    setGovMember(member);
    setGovAction(action);
    setGovNote('');
    setGovMsg(null);
  };

  const handleGovernanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govMember) return;
    const text = govNote.trim();

    if (govAction === 'nominate' && text.length < 20) {
      setGovMsg({ text: 'Nomination statement must be at least 20 characters.', isError: true });
      return;
    }
    if (govAction !== 'nominate' && !text) {
      setGovMsg({ text: 'Please record a reason before updating tenure status.', isError: true });
      return;
    }

    setGovBusy(true);
    setGovMsg(null);
    try {
      if (govAction === 'nominate') {
        const res = await fetch('/api/applications/nominate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nomineeId: govMember.userId, statement: text }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Nomination failed.');
        setGovMsg({ text: 'Promotion nomination submitted for Director review.' });
      } else {
        const res = await fetch('/api/memberships/revoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetUserId: govMember.userId,
            newStatus: govAction,
            reason: text,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Tenure update failed.');
        setMembers((prev) => prev.filter((item) => item.userId !== govMember.userId));
        setGovMsg({ text: `Membership updated to ${govAction}.` });
      }
    } catch (err) {
      setGovMsg({
        text: err instanceof Error ? err.message : 'Governance action failed.',
        isError: true,
      });
    } finally {
      setGovBusy(false);
    }
  };

  const renderMemberMenu = (member: WorkspaceTeamMember) => {
    const isSelf = member.userId === currentUser.id;
    const isOpen = openMenuId === member.userId;

    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenuId(isOpen ? null : member.userId)}
          aria-label={`Actions for ${member.fullName}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#777570] dark:text-[#A39E96] hover:bg-[#EAE7E0] dark:hover:bg-[#2A2825] hover:text-[#202020] dark:hover:text-[#F4F3EF] transition-colors cursor-pointer"
        >
          <MoreVertical className="h-4 w-4" />
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpenMenuId(null)} />
            <div className="absolute right-0 top-9 z-30 w-48 rounded-[16px] border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-1.5 shadow-[0_18px_36px_-12px_rgba(20,20,20,0.22)]">
              <Link
                href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                onClick={() => setOpenMenuId(null)}
                className="flex items-center justify-between rounded-[11px] px-3 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#312F2B] no-underline"
              >
                <span>{isSelf ? 'Open My Profile' : 'Inspect Dossier'}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
              </Link>

              {member.linkedinUrl && (
                <a
                  href={member.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpenMenuId(null)}
                  className="flex items-center justify-between rounded-[11px] px-3 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#312F2B] no-underline"
                >
                  <span>LinkedIn Profile</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                </a>
              )}

              {isLeader && !isSelf && member.role === 'core_team' && (
                <button
                  type="button"
                  onClick={() => openGovernance(member, 'nominate')}
                  className="flex w-full items-center gap-2 rounded-[11px] border-0 bg-transparent px-3 py-2 text-left text-xs font-medium text-[#202020] dark:text-[#F4F3EF] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#312F2B] cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#C51E2E]" />
                  <span>Nominate Advisor</span>
                </button>
              )}

              {isDirector && !isSelf && member.role !== 'director' && (
                <>
                  <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => openGovernance(member, 'departed')}
                    className="flex w-full items-center gap-2 rounded-[11px] border-0 bg-transparent px-3 py-2 text-left text-xs font-medium text-[#777570] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#312F2B] cursor-pointer"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    <span>Mark Departed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGovernance(member, 'suspended')}
                    className="flex w-full items-center gap-2 rounded-[11px] border-0 bg-transparent px-3 py-2 text-left text-xs font-medium text-[#C51E2E] hover:bg-[#C51E2E]/10 cursor-pointer"
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Suspend Tenure</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={currentUser.id}
        fullName={currentUser.fullName}
        avatarUrl={currentUser.avatarUrl}
      />

      {/* Reference-2 Inspired Dark Header Hero Overlapping Light Card Roster */}
      <div className="relative">
        <section className="rounded-[26px] bg-[#202020] dark:bg-[#1A1917] px-5 pt-6 pb-16 sm:px-8 sm:pt-7 sm:pb-24 text-[#FCFBF8] shadow-[0_18px_42px_-18px_rgba(20,20,20,0.45)]">
          {/* Top Title Row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="m-0 font-display text-[30px] sm:text-[36px] font-medium leading-[1.08] tracking-[-0.03em] text-[#FCFBF8]">
                  Core Team
                </h1>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/80 tabular-nums">
                  {filtered.length}
                </span>
              </div>
              <p className="mt-1.5 mb-0 text-[12px] sm:text-[13px] font-normal text-white/60">
                {counts.directors} Executive · {counts.advisors} Advisors · {counts.core} Core Operations
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isLeader ? (
                <Link
                  href="/account/applications"
                  className="inline-flex items-center gap-2 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-2 text-xs sm:text-[13px] font-medium text-white no-underline shadow-sm transition-colors"
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>Approvals Queue</span>
                  {pendingApplicationsCount > 0 && (
                    <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                      {pendingApplicationsCount}
                    </span>
                  )}
                </Link>
              ) : (
                <Link
                  href="/workspace/profile"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FCFBF8] px-4 py-2 text-xs sm:text-[13px] font-medium text-[#202020] no-underline hover:bg-[#EAE7E0] transition-colors"
                >
                  <span>My Profile</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Filter Bar inside Dark Hero (Reference 2) */}
          <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Scrollable Filter Chips on Mobile + Clean Pill Filters on Desktop */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(
                  [
                    { id: 'all', label: `All (${counts.total})` },
                    { id: 'director', label: `Director (${counts.directors})` },
                    { id: 'advisor', label: `Advisor (${counts.advisors})` },
                    { id: 'core_team', label: `Core Team (${counts.core})` },
                  ] as const
                ).map((chip) => {
                  const active = roleFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setRoleFilter(chip.id)}
                      className={`m-0 border-0 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#FCFBF8] text-[#202020]'
                          : 'bg-white/[0.08] text-white/75 hover:bg-white/[0.15] hover:text-white'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* Domain Filter Select */}
              <div className="relative">
                <select
                  aria-label="Filter by operating domain"
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value)}
                  className="appearance-none rounded-full border border-white/12 bg-white/[0.08] pl-3.5 pr-8 py-1.5 text-xs font-medium text-white/90 focus:border-[#C51E2E] focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-[#242424] text-white">All Domains</option>
                  <option value="research_digital" className="bg-[#242424] text-white">Research &amp; Digital</option>
                  <option value="programs_experiences" className="bg-[#242424] text-white">Programs &amp; Experiences</option>
                  <option value="partnerships_ecosystem" className="bg-[#242424] text-white">Partnerships &amp; Ecosystem</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/60" />
              </div>
            </div>

            {/* Right: Search Input + Grid/List Toggle */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/45" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search teammate…"
                  className="w-full rounded-full border border-white/12 bg-white/[0.08] pl-8 pr-3.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:border-[#C51E2E] focus:bg-white/[0.12] focus:outline-none"
                />
              </div>

              <div className="hidden sm:inline-flex items-center rounded-full bg-white/[0.08] p-1 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`m-0 border-0 inline-flex h-7 w-7 items-center justify-center rounded-full p-0 cursor-pointer transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#C51E2E] text-white'
                      : 'bg-transparent text-white/60 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`m-0 border-0 inline-flex h-7 w-7 items-center justify-center rounded-full p-0 cursor-pointer transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#C51E2E] text-white'
                      : 'bg-transparent text-white/60 hover:text-white'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Overlapping Rosters Grid / Mobile Compact Roster */}
        <section className="relative z-10 -mt-9 sm:-mt-14 px-1 sm:px-3">
          {filtered.length === 0 ? (
            <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-10 text-center shadow-[0_14px_34px_-16px_rgba(20,20,20,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
              <p className="m-0 text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                No members match the active role or domain filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setRoleFilter('all');
                  setDomainFilter('all');
                  setSearchQuery('');
                }}
                className="mt-3 border-0 rounded-full bg-[#242424] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-3 sm:p-5 shadow-[0_14px_34px_-16px_rgba(20,20,20,0.14)] border border-black/[0.04] dark:border-white/[0.06] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filtered.map((member) => {
                const isSelf = member.userId === currentUser.id;
                const domainText = member.domain
                  ? DOMAIN_LABELS[member.domain] ?? member.domain
                  : member.role === 'director'
                    ? 'Executive Council'
                    : member.role === 'advisor'
                      ? 'Advisory Board'
                      : 'Core Operations';

                return (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-3 py-3 px-2 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Link
                        href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                        className="h-10 w-10 rounded-full overflow-hidden bg-[#EAE7E0] dark:bg-[#2A2825] shrink-0 flex items-center justify-center no-underline"
                      >
                        {member.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={member.avatarUrl}
                            alt={member.fullName}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF]">
                            {member.fullName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </Link>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                            className="text-sm font-medium text-[#202020] dark:text-[#F4F3EF] hover:text-[#C51E2E] no-underline truncate"
                          >
                            {member.fullName}
                          </Link>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                              member.role === 'core_team'
                                ? 'bg-[#C51E2E]/10 text-[#C51E2E]'
                                : 'bg-[#EAE7E0] dark:bg-[#2A2825] text-[#202020] dark:text-[#F4F3EF]'
                            }`}
                          >
                            {ROLE_LABELS[member.role]}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#777570] dark:text-[#A39E96] truncate">
                          {member.designation || ROLE_LABELS[member.role]} · {domainText}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="hidden md:block text-right text-[11px] text-[#777570] dark:text-[#A39E96] tabular-nums">
                        <div>{member.eventsCount} events · {member.squadsCount} squads</div>
                        <div>Joined {formatJoinDate(member.effectiveFrom)}</div>
                      </div>
                      {renderMemberMenu(member)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Mobile Dedicated Compact Dossier Rows (< sm) */}
              <div className="sm:hidden space-y-2.5">
                {filtered.map((member) => {
                  const isSelf = member.userId === currentUser.id;
                  const domainText = member.domain
                    ? DOMAIN_LABELS[member.domain] ?? member.domain
                    : member.role === 'director'
                      ? 'Executive Council'
                      : member.role === 'advisor'
                        ? 'Advisory'
                        : 'Operations';

                  return (
                    <article
                      key={member.userId}
                      className="rounded-[18px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-3.5 shadow-[0_10px_28px_-14px_rgba(20,20,20,0.14)] border border-black/[0.04] dark:border-white/[0.06]"
                    >
                      <div className="flex items-start gap-3">
                        <Link
                          href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                          className="h-12 w-12 rounded-full overflow-hidden bg-[#EAE7E0] dark:bg-[#2A2825] shrink-0 flex items-center justify-center no-underline"
                        >
                          {member.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.avatarUrl}
                              alt={member.fullName}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-display text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                              {member.fullName.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <Link
                              href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                              className="font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF] no-underline truncate"
                            >
                              {member.fullName}
                            </Link>
                            {renderMemberMenu(member)}
                          </div>
                          <p className="m-0 text-[11px] text-[#777570] dark:text-[#A39E96] truncate">
                            {member.designation || ROLE_LABELS[member.role]}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                member.role === 'core_team'
                                  ? 'bg-[#C51E2E]/10 text-[#C51E2E]'
                                  : 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                              }`}
                            >
                              {ROLE_LABELS[member.role]}
                            </span>
                            <span className="rounded-full bg-[#F4F3EF] dark:bg-[#282623] px-2 py-0.5 text-[10px] text-[#4C4943] dark:text-[#CFCAC1]">
                              {domainText}
                            </span>
                            <span className="text-[10px] text-[#777570] dark:text-[#A39E96] tabular-nums ml-auto">
                              {member.eventsCount} ev · {formatJoinDate(member.effectiveFrom)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Tablet & Desktop Reference-2 Multi-Column Member Cards (>= sm) */}
              <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filtered.map((member) => {
                  const isSelf = member.userId === currentUser.id;
                  const domainText = member.domain
                    ? DOMAIN_LABELS[member.domain] ?? member.domain
                    : member.role === 'director'
                      ? 'Executive Council'
                      : member.role === 'advisor'
                        ? 'Advisory Board'
                        : 'Core Operations';

                  return (
                    <article
                      key={member.userId}
                      className="relative flex flex-col rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 shadow-[0_14px_32px_-16px_rgba(20,20,20,0.16)] border border-black/[0.04] dark:border-white/[0.06] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      {/* Top-right Contextual Dots */}
                      <div className="absolute right-2.5 top-2.5">
                        {renderMemberMenu(member)}
                      </div>

                      {/* Centered Portrait & Status Badge (Reference 2 signature) */}
                      <div className="flex flex-col items-center text-center pt-1 pb-3.5">
                        <Link
                          href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                          className="h-14 w-14 rounded-full overflow-hidden bg-[#EAE7E0] dark:bg-[#2A2825] flex items-center justify-center ring-2 ring-black/[0.04] dark:ring-white/[0.08] no-underline"
                        >
                          {member.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.avatarUrl}
                              alt={member.fullName}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
                              {member.fullName.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </Link>

                        <Link
                          href={isSelf ? '/workspace/profile' : `/members/${member.userId}`}
                          className="mt-2.5 font-display text-[15px] font-medium text-[#202020] dark:text-[#F4F3EF] hover:text-[#C51E2E] no-underline line-clamp-1"
                        >
                          {member.fullName}
                        </Link>
                        <p className="mt-0.5 mb-2 text-[11px] font-normal text-[#777570] dark:text-[#A39E96] line-clamp-1">
                          {member.designation || ROLE_LABELS[member.role]}
                        </p>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] ${
                            member.role === 'director'
                              ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                              : member.role === 'advisor'
                                ? 'bg-[#EAE7E0] dark:bg-[#2E2C28] text-[#202020] dark:text-[#F4F3EF]'
                                : 'bg-[#C51E2E]/10 text-[#C51E2E]'
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                          <span>ACTIVE · {ROLE_LABELS[member.role]}</span>
                        </span>
                      </div>

                      {/* Middle Soft Pill Info Box */}
                      <div className="rounded-[12px] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2.5 space-y-1.5 text-[11px] text-[#4C4943] dark:text-[#D5D1C9]">
                        <div className="flex items-center gap-2 min-w-0">
                          <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#777570]" />
                          <span className="truncate font-medium">{domainText}</span>
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#777570]" />
                          <span className="truncate">
                            {member.college || 'Acropolis Institute, Indore'}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Soft Key-Value Box */}
                      <div className="mt-2 rounded-[12px] bg-[#EAE7E0]/75 dark:bg-[#252421] px-3 py-2.5 space-y-1 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#777570] dark:text-[#A39E96] flex items-center gap-1">
                            <Layers className="h-3 w-3" />
                            Participation
                          </span>
                          <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                            {member.eventsCount} ev · {member.squadsCount} squads
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#777570] dark:text-[#A39E96]">Date of Joining</span>
                          <span className="font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
                            {formatJoinDate(member.effectiveFrom)}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Advisor / Director Governance Action Modal */}
      {govMember && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setGovMember(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-[26px] sm:rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.08]"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C51E2E]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {govAction === 'nominate'
                      ? 'Advisor Nomination'
                      : govAction === 'departed'
                        ? 'End Tenure'
                        : 'Suspend Membership'}
                  </span>
                </div>
                <h2 className="mt-1 m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
                  {govMember.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGovMember(null)}
                className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] h-8 w-8 inline-flex items-center justify-center p-0 text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGovernanceSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                  {govAction === 'nominate'
                    ? 'Nomination statement (min 20 characters)'
                    : 'Official reason for status change'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={govNote}
                  onChange={(e) => setGovNote(e.target.value)}
                  placeholder={
                    govAction === 'nominate'
                      ? 'Describe leadership contributions and readiness for Advisor council…'
                      : 'State clear reason recorded in audit logs…'
                  }
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2.5 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none resize-none"
                />
              </div>

              {govMsg && (
                <div
                  className={`flex items-center gap-2 rounded-[12px] px-3 py-2 text-xs ${
                    govMsg.isError
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {govMsg.isError ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  <span>{govMsg.text}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGovMember(null)}
                  className="m-0 border-0 rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={govBusy}
                  className={`m-0 border-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50 ${
                    govAction === 'suspended' ? 'bg-[#C51E2E]' : 'bg-[#242424] hover:bg-[#C51E2E]'
                  }`}
                >
                  {govBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {govAction === 'nominate'
                      ? 'Submit Nomination'
                      : govAction === 'departed'
                        ? 'Mark Departed'
                        : 'Confirm Suspension'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceAmbientShell>
  );
}
