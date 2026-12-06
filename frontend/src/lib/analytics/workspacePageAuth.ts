import { redirect } from 'next/navigation';
import { createClient } from '../supabase/server';
import { getUserRole, type AppRole } from '../auth/authorization';

export async function requireWorkspacePageAuth(): Promise<{
  userId: string;
  role: AppRole;
}> {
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

  return { userId: user.id, role };
}
