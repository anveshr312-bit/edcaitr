import { redirect } from 'next/navigation';
import { createClient } from '../supabase/server';
import { getSessionAuth, getUserRole, type AppRole } from '../auth/authorization';

export async function requireWorkspacePageAuth(): Promise<{
  userId: string;
  role: AppRole;
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>;
}> {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const session = await getSessionAuth();
  if (!session) redirect('/account');

  const role = await getUserRole(session.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  if (role === 'director' && session.aal !== 'aal2') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  return { userId: session.id, role, supabase };
}
