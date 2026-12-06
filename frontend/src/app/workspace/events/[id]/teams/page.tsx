import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import EventTeamsClient from './EventTeamsClient';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventTeamsPage({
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

  const [
    identity,
    { data: event },
    { data: teams },
    { data: members },
    { data: candidates },
    { data: canManage },
    { data: spocs },
  ] = await Promise.all([
    getMemberHeaderContext(user.id),
    supabase.from('events').select('id, title').eq('id', id).maybeSingle(),
    supabase.from('operational_teams').select('code, name, description, display_order').order('display_order'),
    supabase
      .from('event_team_members')
      .select('id, user_id, team_code, is_coordinator, profiles!user_id(full_name, designation)')
      .eq('event_id', id),
    supabase.rpc('get_approved_spoc_candidates'),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: user.id }),
    supabase
      .from('event_spocs')
      .select('id, user_id, is_primary, profiles!user_id(full_name, designation)')
      .eq('event_id', id),
  ]);

  if (!event) notFound();

  const studentCandidates = (
    (candidates as { id: string; full_name: string; designation: string | null; role: string }[]) ?? []
  ).filter((c) => c.role !== 'director' && c.role !== 'advisor');

  const normalizedMembers = (members ?? []).map((m) => {
    const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
    return {
      id: String(m.id),
      user_id: String(m.user_id),
      team_code: String(m.team_code),
      is_coordinator: Boolean(m.is_coordinator),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed Member',
      designation: p?.designation ? String(p.designation) : null,
    };
  });

  const normalizedSpocs = (spocs ?? []).map((s) => {
    const p = Array.isArray(s.profiles) ? (s.profiles[0] ?? null) : (s.profiles ?? null);
    return {
      id: String(s.id),
      user_id: String(s.user_id),
      is_primary: Boolean(s.is_primary),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed SPOC',
      designation: p?.designation ? String(p.designation) : null,
    };
  });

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
                Operational Teams &amp; Task Allocation
              </h1>
              <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                {normalizedMembers.length} member{normalizedMembers.length !== 1 ? 's' : ''} assigned across squads ·{' '}
                {normalizedSpocs.length} SPOC{normalizedSpocs.length !== 1 ? 's' : ''}
              </p>
            </div>

            {canManage && (
              <div className="flex gap-2 flex-wrap">
                <a
                  href={`/api/events/${id}/exports/task-allocation?format=xlsx`}
                  download
                  className="inline-flex items-center rounded-full bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 no-underline hover:bg-emerald-500/20"
                >
                  Export Excel (.xlsx)
                </a>
                <a
                  href={`/api/events/${id}/exports/task-allocation?format=pdf`}
                  download
                  className="inline-flex items-center rounded-full bg-[#C51E2E]/10 px-3.5 py-1.5 text-xs font-medium text-[#C51E2E] no-underline hover:bg-[#C51E2E]/20"
                >
                  Export PDF (.pdf)
                </a>
              </div>
            )}
          </div>

          <EventSubNav eventId={id} />
        </section>

        <section>
          <EventTeamsClient
            eventId={id}
            teams={teams ?? []}
            initialMembers={normalizedMembers}
            initialSpocs={normalizedSpocs}
            candidates={studentCandidates}
            canManage={Boolean(canManage)}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
