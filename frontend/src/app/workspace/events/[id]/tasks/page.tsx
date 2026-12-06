import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import EventTasksClient from './EventTasksClient';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventTasksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  const [identity, { data: event }, { data: teams }, { data: tasks }, { data: members }, { data: canManage }] =
    await Promise.all([
      getMemberHeaderContext(user.id),
      supabase.from('events').select('id, title').eq('id', id).maybeSingle(),
      supabase.from('operational_teams').select('code, name').order('display_order'),
      supabase
        .from('tasks')
        .select('id, team_code, title, brief, deliverable_spec, assignee_id, status, blocker_note, submission_url, due_at')
        .eq('event_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('event_team_members')
        .select('user_id, team_code, profiles!user_id(full_name)')
        .eq('event_id', id),
      supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: user.id }),
    ]);

  if (!event) notFound();

  const assignees = Array.from(
    new Map(
      (members ?? []).map((m) => {
        const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
        return [
          String(m.user_id),
          { id: String(m.user_id), full_name: p?.full_name ? String(p.full_name) : 'Unnamed' },
        ];
      })
    ).values()
  );

  const openCount = (tasks ?? []).filter((t) => t.status !== 'approved').length;
  const blockedCount = (tasks ?? []).filter((t) => t.blocker_note).length;

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Link
                href={`/workspace/events/${id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline mb-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{event.title}</span>
              </Link>
              <h1 className="m-0 font-display text-[26px] sm:text-[32px] font-medium leading-[1.12] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
                Task Board
              </h1>
            </div>

            <div className="flex items-end gap-6">
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {openCount}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Open Tasks</div>
              </div>
              {blockedCount > 0 && (
                <div>
                  <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#C51E2E]">
                    {blockedCount}
                  </div>
                  <div className="mt-1 text-[11px] text-[#C51E2E]">Blocked</div>
                </div>
              )}
            </div>
          </div>

          <EventSubNav eventId={id} />

          {canManage && (
            <div className="flex gap-2 flex-wrap pt-1">
              <a
                href={`/api/events/${id}/exports/task-allocation?format=xlsx`}
                download
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium no-underline hover:bg-emerald-500/20"
              >
                Task Allocation (.xlsx)
              </a>
              <a
                href={`/api/events/${id}/exports/task-allocation?format=pdf`}
                download
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C51E2E]/10 text-[#C51E2E] text-xs font-medium no-underline hover:bg-[#C51E2E]/20"
              >
                Task Allocation (.pdf)
              </a>
            </div>
          )}
        </section>

        <section>
          <EventTasksClient
            eventId={id}
            teams={teams ?? []}
            initialTasks={tasks ?? []}
            assignees={assignees}
            canManage={Boolean(canManage)}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
