import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, QrCode } from 'lucide-react';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import CheckinClient from './CheckinClient';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventCheckinPage({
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

  const [identity, { data: event }] = await Promise.all([
    getMemberHeaderContext(user.id),
    supabase.from('events').select('id, title, slug, google_sheet_id').eq('id', id).maybeSingle(),
  ]);

  if (!event) notFound();

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="flex items-center justify-between gap-2 rounded-full bg-[#FCFBF8] dark:bg-[#1E1D1B] px-4 py-2.5 shadow-[0_8px_24px_-12px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
          <Link
            href={`/workspace/events/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline min-w-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{event.title}</span>
          </Link>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] px-3 py-1 text-[11px] font-medium text-white shrink-0">
            <QrCode className="h-3.5 w-3.5" />
            <span>Gate Scanner</span>
          </div>
        </div>

        <CheckinClient eventId={id} />

        <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 border border-black/[0.04] dark:border-white/[0.06]">
          <EventSubNav eventId={id} slug={event.slug} />
        </div>
      </div>
    </WorkspaceAmbientShell>
  );
}
