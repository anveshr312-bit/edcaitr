import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberContributions,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceContributionsClient } from './WorkspaceContributionsClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceContributionsPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [ayConfig, contributions] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberContributions(userId, 'lifetime'),
  ]);

  return (
    <WorkspaceContributionsClient
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialData={contributions}
    />
  );
}
