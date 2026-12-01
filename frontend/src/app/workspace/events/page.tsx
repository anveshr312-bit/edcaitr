import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
import WorkspaceEventsClient from './WorkspaceEventsClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceEventsPage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  const { data: events } = await supabase
    .from('events')
    .select('id, slug, title, status, starts_at, venue, is_paid, fee_amount')
    .order('created_at', { ascending: false })
    .limit(60);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-3 py-4 sm:px-6 sm:py-6">
      <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading events…</div>}>
        <WorkspaceEventsClient initialEvents={events ?? []} />
      </Suspense>
    </div>
  );
}
