import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, QrCode } from 'lucide-react';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import CheckinClient from './CheckinClient';

export const dynamic = 'force-dynamic';

export default async function EventCheckinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  const { data: event } = await supabase
    .from('events')
    .select('id, title, google_sheet_id')
    .eq('id', id)
    .maybeSingle();

  if (!event) notFound();

  return (
    <div className="mx-auto w-full max-w-xl space-y-3 px-2 py-2 sm:px-4 sm:py-6">
      {/* Sleek, Compact Top Navigation for Gate Volunteers */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
        <Link
          href={`/workspace/events/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[#C01E30] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="truncate max-w-[180px] sm:max-w-xs">{event.title}</span>
        </Link>

        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C01E30] bg-[#C01E30]/10 px-2.5 py-1 rounded-full border border-[#C01E30]/20">
          <QrCode className="h-3.5 w-3.5" />
          <span>Gate Scanner</span>
        </div>
      </div>

      {/* Primary Scanner Viewport - Positioned at the very top for zero-scroll scanning */}
      <CheckinClient eventId={id} />
    </div>
  );
}
