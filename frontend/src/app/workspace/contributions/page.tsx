import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberContributions,
  getMemberHeaderContext,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceContributionsClient } from './WorkspaceContributionsClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceContributionsPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [ayConfig, identity, contributions] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberHeaderContext(userId),
    getMemberContributions(userId, 'lifetime'),
  ]);

  return (
    <WorkspaceContributionsClient
      userId={identity.id}
      fullName={identity.fullName}
      avatarUrl={identity.avatarUrl}
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialData={contributions}
    />
  );
}
