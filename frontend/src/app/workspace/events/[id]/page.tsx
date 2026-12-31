import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireWorkspacePageAuth } from '../../../../lib/analytics/workspacePageAuth';
import { createAdminClient } from '../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../lib/analytics/serverAnalytics';
import { getCachedSpocCandidates } from '../../../../lib/workspace/lookups';
import ManageEventClient from './ManageEventClient';
import EventSubNav from '../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function ManageEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, role, supabase } = await requireWorkspacePageAuth();
  const canDeleteEvent = role === 'advisor' || role === 'director';
  const admin = createAdminClient();

  const [
    identity,
    { data: event },
    { data: spocs },
    { data: guests },
    studentCandidates,
    { data: canManage },
    { data: designMember },
    { count: totalRegistrations },
    { count: confirmedRegistrations },
    { count: checkedInCount },
    { data: taskRows },
    { count: assignedSquadMembersCount },
  ] = await Promise.all([
    getMemberHeaderContext(userId),
    supabase.from('events').select('*').eq('id', id).maybeSingle(),
    admin
      .from('event_spocs')
      .select('user_id, is_primary, profiles!user_id(full_name, designation)')
      .eq('event_id', id),
    supabase.from('event_guests').select('*').eq('event_id', id).order('display_order'),
    getCachedSpocCandidates(),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: userId }),
    admin
      .from('event_team_members')
      .select('id')
      .eq('event_id', id)
      .eq('user_id', userId)
      .eq('team_code', 'DESIGN')
      .maybeSingle(),
    admin.from('registrations').select('id', { count: 'exact', head: true }).eq('event_id', id),
    admin
      .from('registrations')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', id)
      .eq('status', 'confirmed'),
    admin.from('attendance_logs').select('id', { count: 'exact', head: true }).eq('event_id', id),
    admin.from('tasks').select('status').eq('event_id', id),
    admin.from('event_team_members').select('id', { count: 'exact', head: true }).eq('event_id', id),
  ]);

  const canEditEmailTemplates = Boolean(canManage || designMember);
  const totalTasksCount = (taskRows ?? []).length;
  const openTasksCount = (taskRows ?? []).filter((t) => t.status !== 'approved').length;
  const liveStats = {
    totalRegistrations: totalRegistrations ?? 0,
    confirmedRegistrations: confirmedRegistrations ?? 0,
    checkedInCount: checkedInCount ?? 0,
    openTasksCount,
    totalTasksCount,
    assignedSquadMembersCount: assignedSquadMembersCount ?? 0,
  };

  if (!event) notFound();

  const candidateMap = new Map(studentCandidates.map((c) => [c.id, c]));

  const normalizedSpocs = (spocs ?? []).map((s) => {
    const p = Array.isArray(s.profiles) ? (s.profiles[0] ?? null) : (s.profiles ?? null);
    const uid = String(s.user_id);
    const cand = candidateMap.get(uid);
    const resolvedName =
      p?.full_name?.trim() ||
      cand?.full_name?.trim() ||
      'Core Member';
    return {
      user_id: uid,
      is_primary: Boolean(s.is_primary),
      full_name: resolvedName,
      designation: p?.designation ? String(p.designation) : cand?.designation ?? null,
    };
  });

  const STATUS_BADGE: Record<string, string> = {
    draft: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    published: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    ongoing: 'bg-[#C51E2E] text-white',
    closed: 'bg-[#EAE7E0] dark:bg-[#2A2825] text-[#777570]',
  };

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/workspace/events"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Events Desk</span>
            </Link>

            <span
              className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                STATUS_BADGE[event.status] ?? 'bg-[#EAE7E0] text-[#777570]'
              }`}
            >
              {event.status}
            </span>
          </div>

          <h1 className="m-0 font-display text-[24px] sm:text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
            {event.title}
          </h1>

          <EventSubNav
            eventId={id}
            slug={event.status !== 'draft' ? event.slug : undefined}
            eventKind={event.event_kind}
            enabledModules={event.enabled_modules}
            canManage={Boolean(canManage)}
            canEditEmailTemplates={canEditEmailTemplates}
          />
        </section>

        <section>
          <ManageEventClient
            event={event}
            initialSpocs={normalizedSpocs}
            initialGuests={guests ?? []}
            candidates={studentCandidates}
            liveStats={liveStats}
            canManage={Boolean(canManage)}
            isAssignedDesigner={Boolean(designMember)}
            canDeleteEvent={canDeleteEvent}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
