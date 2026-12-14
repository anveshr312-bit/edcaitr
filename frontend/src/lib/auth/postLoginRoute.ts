import { redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from './authorization';

export async function getPendingApplicationForUser(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from('applications')
    .select('id, application_type, status, statement, created_at')
    .eq('applicant_id', userId)
    .eq('status', 'pending')
    .is('reviewed_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export async function resolvePostLoginDestination(
  userId: string,
  hasAal2: boolean,
  requestedNext?: string | null
): Promise<string> {
  const admin = createAdminClient();
  const [role, pendingApp, profileRes] = await Promise.all([
    getUserRole(userId),
    getPendingApplicationForUser(userId),
    admin
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', userId)
      .maybeSingle(),
  ]);

  const cleanNext =
    requestedNext && requestedNext !== '/account/dashboard' && requestedNext !== '/account'
      ? requestedNext
      : null;

  if (role === 'director' && !hasAal2) {
    const target = cleanNext || '/workspace';
    return `/account/mfa?next=${encodeURIComponent(target)}`;
  }

  if (role === 'participant' && pendingApp) {
    return '/account/pending';
  }

  if (role === 'participant' && !profileRes.data?.onboarding_completed) {
    return '/onboarding';
  }

  if (role === 'participant') {
    return cleanNext || '/';
  }

  return cleanNext || '/workspace';
}

export async function redirectIfPendingApplication(userId: string): Promise<void> {
  const [role, pendingApp] = await Promise.all([
    getUserRole(userId),
    getPendingApplicationForUser(userId),
  ]);
  if (role === 'participant' && pendingApp) {
    redirect('/account/pending');
  }
}
