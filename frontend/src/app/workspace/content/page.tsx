import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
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

  const [headerCtx, initialContent] = await Promise.all([
    getMemberHeaderContext(user.id),
    loadSiteContent(),
  ]);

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
