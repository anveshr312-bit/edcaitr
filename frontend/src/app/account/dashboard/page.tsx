import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getSessionAuth, getUserRole } from '../../../lib/auth/authorization';
import { getPendingApplicationForUser } from '../../../lib/auth/postLoginRoute';

export const dynamic = 'force-dynamic';

export default async function AccountDashboardRedirectPage() {
  const [supabase, sessionUser] = await Promise.all([
    createClient(),
    getSessionAuth(),
  ]);

  if (!supabase || !sessionUser) {
    redirect('/account');
  }

  const role = await getUserRole(sessionUser.id);

  if (role === 'director') {
    let isAal2 = sessionUser.aal === 'aal2';
    if (!isAal2) {
      const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      isAal2 = mfaData?.currentLevel === 'aal2';
    }
    if (!isAal2) {
      redirect('/account/mfa?required=1&next=/workspace');
    }
  }

  if (['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/workspace');
  }

  const admin = createAdminClient();
  const [pendingApp, profileRes] = await Promise.all([
    getPendingApplicationForUser(sessionUser.id),
    admin
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', sessionUser.id)
      .maybeSingle(),
  ]);

  if (pendingApp) {
    redirect('/account/pending');
  }

  if (!profileRes.data?.onboarding_completed) {
    redirect('/onboarding');
  }

  redirect('/portal');
}
