import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '../../../../lib/supabase/server';
import { getUserRole } from '../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../lib/analytics/serverAnalytics';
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

  const [identity, { data: event }, { data: spocs }, { data: guests }, { data: candidates }] =
    await Promise.all([
      getMemberHeaderContext(user.id),
      supabase.from('events').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('event_spocs')
        .select('user_id, is_primary, profiles!user_id(full_name, designation)')
        .eq('event_id', id),
      supabase.from('event_guests').select('*').eq('event_id', id).order('display_order'),
      supabase.rpc('get_approved_spoc_candidates'),
    ]);

  if (!event) notFound();

  const studentCandidates = (
    (candidates as { id: string; full_name: string; designation: string | null; role: string }[]) ?? []
  ).filter((c) => c.role !== 'director' && c.role !== 'advisor');

  const normalizedSpocs = (spocs ?? []).map((s) => {
    const p = Array.isArray(s.profiles) ? (s.profiles[0] ?? null) : (s.profiles ?? null);
    return {
      user_id: String(s.user_id),
      is_primary: Boolean(s.is_primary),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed',
      designation: p?.designation ? String(p.designation) : null,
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

          <EventSubNav eventId={id} slug={event.status !== 'draft' ? event.slug : undefined} />
        </section>

        <section>
          <ManageEventClient
            event={event}
            initialSpocs={normalizedSpocs}
            initialGuests={guests ?? []}
            candidates={studentCandidates}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
