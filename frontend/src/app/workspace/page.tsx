import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileEdit,
  HelpCircle,
  Paintbrush,
  Plus,
  QrCode,
  Settings,
  Users,
} from 'lucide-react';
import { createClient } from '../../lib/supabase/server';
import { getUserRole } from '../../lib/auth/authorization';
import { WorkspaceHubTabs } from '../../components/workspace/WorkspaceHubTabs';

export const dynamic = 'force-dynamic';

const DOMAIN_TITLES: Record<string, string> = {
  research_digital: 'Research & Digital',
  programs_experiences: 'Programs & Experiences',
  partnerships_ecosystem: 'Partnerships & Ecosystem',
};

export default async function WorkspaceHomePage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  // Mandatory Director MFA check
  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  const [{ data: myTeams }, { data: openTasksData }, { data: eventsData }, { data: profile }] = await Promise.all([
    supabase
      .from('event_team_members')
      .select('id, event_id, team_code, is_coordinator, operational_teams(name), events(id, title, starts_at)')
      .eq('user_id', user.id)
      .limit(20),
    supabase
      .from('tasks')
      .select('id, event_id, team_code, title, status, blocker_note, due_at, events(title)')
      .neq('status', 'approved')
      .order('due_at', { ascending: true, nullsFirst: false })
      .limit(20),
    supabase
      .from('events')
      .select('id, title, slug, status, starts_at, venue')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('profiles')
      .select('full_name, domain')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const openTasks = openTasksData ?? [];
  const blockedTasks = openTasks.filter((t) => t.blocker_note);
  const events = eventsData ?? [];
  const activeEvents = events.filter((e) => e.status === 'published' || e.status === 'ongoing');
  const draftEvents = events.filter((e) => e.status === 'draft');
  const primaryQrEvent = activeEvents[0];

  return (
    <div className="mx-auto w-full max-w-[1200px] px-3 py-4 sm:px-6 sm:py-6 space-y-4">
      {/* 1. COMPACT COMMAND BAR — PRIMARY ACTIONS IMMEDIATELY AT TOP */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87] mb-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C01E30]" />
              <span>
                {role === 'core_team' && profile?.domain
                  ? DOMAIN_TITLES[profile.domain] ?? 'Core Team'
                  : role.replace('_', ' ')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Workspace Hub
            </h1>
          </div>

          {/* 1-Tap Quick Action Grid (Mobile 2x2, Desktop inline) */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {primaryQrEvent ? (
              <Link
                href={`/workspace/events/${primaryQrEvent.id}/checkin`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C01E30] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#9E1625] transition-all min-h-[40px]"
              >
                <QrCode className="h-4 w-4 shrink-0" />
                <span>Scan QR</span>
              </Link>
            ) : (
              <Link
                href="/workspace/events"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C01E30] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#9E1625] transition-all min-h-[40px]"
              >
                <QrCode className="h-4 w-4 shrink-0" />
                <span>QR Scanner</span>
              </Link>
            )}

            <Link
              href="/workspace/events/new"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C01E30]/35 bg-[#C01E30]/10 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#C01E30] dark:text-[#E67C87] hover:bg-[#C01E30]/20 transition-all min-h-[40px]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Create Event</span>
            </Link>

            <Link
              href="/workspace/events?status=draft"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-2.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:border-amber-500/50 transition-all min-h-[40px]"
            >
              <FileEdit className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Drafts ({draftEvents.length})</span>
            </Link>

            <Link
              href="/developer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all min-h-[40px]"
            >
              <Paintbrush className="h-3.5 w-3.5 shrink-0" />
              <span>CMS Studio</span>
            </Link>
          </div>
        </div>

        {/* Compact 4-KPI Strip */}
        <div className="mt-4 grid grid-cols-4 gap-2 pt-3 border-t border-[var(--border-hairline)] text-center">
          <Link href="/workspace/events" className="rounded-xl bg-[var(--surface-subtle)] p-2 hover:border-[#C01E30]/40 border border-transparent transition-all">
            <div className="text-base sm:text-lg font-bold text-[var(--text-primary)]">{activeEvents.length}</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">Live Events</div>
          </Link>
          <Link href="/workspace/events?status=draft" className="rounded-xl bg-[var(--surface-subtle)] p-2 hover:border-amber-500/40 border border-transparent transition-all">
            <div className="text-base sm:text-lg font-bold text-amber-600 dark:text-amber-400">{draftEvents.length}</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">Drafts</div>
          </Link>
          <div className="rounded-xl bg-[var(--surface-subtle)] p-2">
            <div className={`text-base sm:text-lg font-bold ${openTasks.length > 0 ? 'text-[#C01E30]' : 'text-emerald-600'}`}>{openTasks.length}</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">Open Tasks</div>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] p-2">
            <div className={`text-base sm:text-lg font-bold ${blockedTasks.length > 0 ? 'text-rose-600' : 'text-[var(--text-primary)]'}`}>
              {(myTeams ?? []).length}
            </div>
            <div className="text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">My Teams</div>
          </div>
        </div>
      </div>

      {/* Domain selection nudge (only 1 compact line if unassigned) */}
      {role === 'core_team' && !profile?.domain && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <HelpCircle className="h-4 w-4 text-[#C01E30] shrink-0" />
            <span>Choose your operating pillar in Profile (Research, Programs, or Partnerships).</span>
          </div>
          <Link href="/account/profile" className="font-bold text-[#C01E30] whitespace-nowrap hover:underline">
            Set Domain →
          </Link>
        </div>
      )}

      {/* 2 & 3. TABBED MOBILE HUB / DESKTOP FULL DECK */}
      <WorkspaceHubTabs
        activeEventsCount={activeEvents.length}
        openTasksCount={openTasks.length}
        squadsCount={(myTeams ?? []).length}
        eventsNode={
          <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] border-l-2 border-[#C01E30] pl-2.5">
            Active Events &amp; Gate Access ({activeEvents.length})
          </h2>
          <Link href="/workspace/events" className="text-xs font-semibold text-[#C01E30] hover:underline">
            All Events ({events.length}) →
          </Link>
        </div>

        {activeEvents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 text-center space-y-2">
            <p className="text-xs text-[var(--text-secondary)]">No live published events right now.</p>
            <div className="flex justify-center gap-2">
              <Link href="/workspace/events/new" className="rounded-xl bg-[#C01E30] px-4 py-2 text-xs font-bold text-white">
                + Create Event
              </Link>
              {draftEvents.length > 0 && (
                <Link href="/workspace/events?status=draft" className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  View Drafts ({draftEvents.length})
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeEvents.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 shadow-xs gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      {ev.status}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {ev.starts_at ? new Date(ev.starts_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Date TBA'}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] line-clamp-1">{ev.title}</h3>
                  {ev.venue && <p className="text-xs text-[var(--text-muted)] truncate">{ev.venue}</p>}
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  <Link
                    href={`/workspace/events/${ev.id}/checkin`}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#C01E30] px-2.5 py-2 text-xs font-bold text-white hover:bg-[#9E1625] min-h-[36px]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Scan QR</span>
                  </Link>
                  <Link
                    href={`/workspace/events/${ev.id}/registrations`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[36px]"
                    title="Registrations"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Regs</span>
                  </Link>
                  <Link
                    href={`/workspace/events/${ev.id}`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[36px]"
                    title="Manage Event"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Manage</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        }
        tasksNode={
          <section className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] border-l-2 border-[#C01E30] pl-2.5">
            Open Tasks ({openTasks.length})
          </h2>

          {openTasks.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 text-xs text-[var(--text-secondary)]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>All caught up — no open tasks.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {openTasks.slice(0, 6).map((task) => {
                const ev = Array.isArray(task.events) ? task.events[0] : task.events;
                const isBlocked = Boolean(task.blocker_note);
                return (
                  <Link
                    key={task.id}
                    href={`/workspace/events/${task.event_id}/tasks`}
                    className={`flex items-center justify-between gap-3 rounded-xl border bg-[var(--surface)] p-3 hover:border-[#C01E30]/50 transition-all ${
                      isBlocked ? 'border-l-4 border-l-rose-500 border-[var(--border-hairline)]' : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase">
                        <span className={isBlocked ? 'text-rose-600' : 'text-[#C01E30]'}>
                          {task.status.replace('_', ' ')}
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">{task.team_code}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">{task.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{ev?.title ?? 'Event'}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>
        }
        squadsNode={
          <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] border-l-2 border-[#C01E30] pl-2.5">
              My Squads ({(myTeams ?? []).length})
            </h2>
            <Link href="/workspace/calendar" className="inline-flex items-center gap-1 text-xs font-semibold text-[#C01E30] hover:underline">
              <Calendar className="h-3.5 w-3.5" />
              <span>Master Calendar →</span>
            </Link>
          </div>

          {!myTeams || myTeams.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 text-xs text-[var(--text-secondary)]">
              No event squad assignments yet. You can still scan QR tickets, create events, and manage tasks above.
            </div>
          ) : (
            <div className="space-y-2">
              {myTeams.slice(0, 6).map((m) => {
                const ev = Array.isArray(m.events) ? m.events[0] : m.events;
                const team = Array.isArray(m.operational_teams) ? m.operational_teams[0] : m.operational_teams;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#C01E30]/10 px-2 py-0.5 text-[10px] font-bold text-[#C01E30]">
                          {team?.name ?? m.team_code}
                        </span>
                        {m.is_coordinator && (
                          <span className="text-[10px] font-semibold text-[var(--text-muted)]">Coordinator</span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate mt-0.5">
                        {ev?.title ?? 'Event'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link href={`/workspace/events/${m.event_id}/checkin`} className="text-xs font-bold text-[#C01E30] hover:underline">
                        QR
                      </Link>
                      <Link href={`/workspace/events/${m.event_id}/tasks`} className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                        Tasks →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        }
      />
    </div>
  );
}
