import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import { getMemberProfileSummary } from '../../../lib/members/memberProfileData';
import { WorkspaceProfileClient } from './WorkspaceProfileClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceProfilePage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/profile');
  }

  let hasMfa = false;
  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    hasMfa = mfaData?.currentLevel === 'aal2';
    if (!hasMfa) {
      redirect('/account/mfa?required=1');
    }
  }

  const admin = createAdminClient();
  const [identity, member, profileAttempt] = await Promise.all([
    getMemberHeaderContext(user.id),
    getMemberProfileSummary(user.id, true),
    admin
      .from('profiles')
      .select('full_name, phone, bio, designation, linkedin_url, avatar_ref, college, enrollment_no, branch, year_of_study, is_public, hide_from_directory, domain, date_of_birth')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  let rawProfile: Record<string, any> | null = profileAttempt.data;
  if (
    profileAttempt.error &&
    (profileAttempt.error.message?.toLowerCase().includes('date_of_birth') ||
      profileAttempt.error.message?.toLowerCase().includes('hide_from_directory') ||
      profileAttempt.error.message?.toLowerCase().includes('branch') ||
      profileAttempt.error.message?.toLowerCase().includes('year_of_study'))
  ) {
    const fallback = await admin
      .from('profiles')
      .select('full_name, phone, bio, designation, linkedin_url, avatar_ref, college, enrollment_no, is_public, domain')
      .eq('id', user.id)
      .maybeSingle();
    rawProfile = fallback.data;
  }

  if (!member) redirect('/workspace');

  const editableProfile = {
    full_name: rawProfile?.full_name ?? member.fullName ?? '',
    phone: rawProfile?.phone ?? '',
    bio: rawProfile?.bio ?? '',
    designation: rawProfile?.designation ?? '',
    linkedin_url: rawProfile?.linkedin_url ?? '',
    avatar_ref: rawProfile?.avatar_ref ?? '',
    college: rawProfile?.college ?? '',
    enrollment_no: rawProfile?.enrollment_no ?? '',
    branch: rawProfile?.branch ?? '',
    year_of_study: rawProfile?.year_of_study ?? '',
    is_public: Boolean(rawProfile?.is_public),
    hide_from_directory: Boolean(rawProfile?.hide_from_directory),
    domain: rawProfile?.domain ?? null,
    date_of_birth: rawProfile?.date_of_birth ? String(rawProfile.date_of_birth).slice(0, 10) : '',
  };

  const canManageDisplay = role === 'advisor' || (role === 'director' && hasMfa);

  return (
    <Suspense fallback={<div className="p-8 text-xs text-[#777570]">Loading profile dossier…</div>}>
      <WorkspaceProfileClient
        userId={user.id}
        userEmail={user.email ?? null}
        userRole={role}
        canManageDisplay={canManageDisplay}
        identity={identity}
        member={member}
        initialEditable={editableProfile}
      />
    </Suspense>
  );
}
