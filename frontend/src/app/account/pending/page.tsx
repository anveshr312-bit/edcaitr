import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
import { getPendingApplicationForUser } from '../../../lib/auth/postLoginRoute';
import PendingClient from './PendingClient';

export const dynamic = 'force-dynamic';

export default async function PendingApplicationPage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const [role, pendingApp] = await Promise.all([
    getUserRole(user.id),
    getPendingApplicationForUser(user.id),
  ]);

  if (role !== 'participant') {
    redirect('/workspace');
  }

  if (!pendingApp) {
    redirect('/');
  }

  return (
    <PendingClient
      applicationType={pendingApp.application_type}
      createdAt={pendingApp.created_at}
    />
  );
}
