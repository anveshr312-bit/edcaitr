import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import WorkspaceEventsClient from './WorkspaceEventsClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function WorkspaceEventsPage() {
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

  const [identity, { data: events }] = await Promise.all([
    getMemberHeaderContext(user.id),
    supabase
      .from('events')
      .select('id, slug, title, status, starts_at, venue, is_paid, fee_amount')
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />
      <Suspense fallback={<div className="p-6 text-xs text-[#777570]">Loading events…</div>}>
        <WorkspaceEventsClient initialEvents={events ?? []} />
      </Suspense>
    </WorkspaceAmbientShell>
  );
}
