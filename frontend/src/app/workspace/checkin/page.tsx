import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
import CheckinClient, { type ScannerEventOption } from '../events/[id]/checkin/CheckinClient';

export const dynamic = 'force-dynamic';

export default async function GlobalCheckinPage() {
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

  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  const { data: activeEvents } = await supabase
    .from('events')
    .select('id, title, slug, status, starts_at, venue')
    .in('status', ['published', 'ongoing'])
    .order('starts_at', { ascending: true, nullsFirst: false })
    .limit(30);

  const normalizedEvents: ScannerEventOption[] = (activeEvents ?? []).map((ev) => ({
    id: String(ev.id),
    title: String(ev.title),
    slug: String(ev.slug),
    status: String(ev.status),
    starts_at: ev.starts_at ? String(ev.starts_at) : null,
    venue: ev.venue ? String(ev.venue) : null,
  }));

  return (
    <CheckinClient
      eventId="auto"
      activeEvents={normalizedEvents}
      backHref="/workspace"
      backLabel="Workspace"
    />
  );
}
