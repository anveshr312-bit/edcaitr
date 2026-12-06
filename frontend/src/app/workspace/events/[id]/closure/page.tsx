import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import ClosureExportsClient from './ClosureExportsClient';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventClosurePage({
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

  const { data: canManage } = await supabase.rpc('can_manage_event', {
    p_event_id: id,
    p_user_id: user.id,
  });
  if (!canManage) redirect('/workspace');

  const [identity, { data: event }, { data: highlights }, { data: manuals }, { count: certCount }] =
    await Promise.all([
      getMemberHeaderContext(user.id),
      supabase
        .from('events')
        .select('id, title, slug, status, drive_folder_url, final_report_url')
        .eq('id', id)
        .maybeSingle(),
      supabase.from('event_highlights').select('*').eq('event_id', id).order('display_order'),
      supabase.from('event_manuals').select('*').eq('event_id', id).order('created_at'),
      supabase.from('certificates').select('*', { count: 'exact', head: true }).eq('event_id', id),
    ]);

  if (!event) notFound();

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
                Highlights, Manuals &amp; Closure
              </h1>
              <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                Upload highlights, participant manuals, manage exports, and archive event lifecycle
              </p>
            </div>

            <div className="flex items-end gap-7">
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums">
                  {(highlights ?? []).length}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Highlights</div>
              </div>
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums">
                  {(manuals ?? []).length}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Manuals</div>
              </div>
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#C51E2E]">
                  {certCount ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Certificates</div>
              </div>
            </div>
          </div>

          <EventSubNav eventId={id} slug={event.status !== 'draft' ? event.slug : undefined} />
        </section>

        <section>
          <ClosureExportsClient
            event={event}
            initialHighlights={highlights ?? []}
            initialManuals={manuals ?? []}
            initialCertCount={certCount ?? 0}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
