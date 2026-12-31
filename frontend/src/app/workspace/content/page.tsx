import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import { loadSiteContent } from '../../../lib/content/siteContent';
import WebsiteContentStudio from '../../../components/workspace/WebsiteContentStudio';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function WorkspaceContentCMSPage() {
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

  // Mandatory Director MFA gate matching the rest of Workspace
  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  let hasCmsAccess = role === 'advisor' || role === 'director';
  if (role === 'core_team') {
    const admin = createAdminClient();
    const { data: prof } = await admin
      .from('profiles')
      .select('can_manage_cms')
      .eq('id', user.id)
      .maybeSingle();
    hasCmsAccess = Boolean(prof?.can_manage_cms);
  }

  const headerCtx = await getMemberHeaderContext(user.id);

  if (!hasCmsAccess) {
    return (
      <WorkspaceAmbientShell>
        <WorkspaceTopBar
          userId={user.id}
          avatarUrl={headerCtx.avatarUrl}
          fullName={headerCtx.fullName}
        />
        <div className="mx-auto max-w-lg rounded-[22px] border border-amber-500/30 bg-amber-500/10 p-6 text-center space-y-2 mt-8">
          <h1 className="m-0 text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
            No-Code CMS Access Required
          </h1>
          <p className="m-0 text-sm text-[#777570] dark:text-[#A39E96]">
            Only Advisors, Directors, and Core Team members granted CMS access by the Director can edit public website content.
          </p>
        </div>
      </WorkspaceAmbientShell>
    );
  }

  const initialContent = await loadSiteContent();

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={user.id}
        avatarUrl={headerCtx.avatarUrl}
        fullName={headerCtx.fullName}
      />
      <WebsiteContentStudio initialContent={initialContent} />
    </WorkspaceAmbientShell>
  );
}
