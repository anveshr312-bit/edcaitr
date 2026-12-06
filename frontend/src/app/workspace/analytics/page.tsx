import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberHeaderContext,
  getOrganizationOverview,
  getOrganizationTrends,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceAnalyticsClient } from './WorkspaceAnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceAnalyticsPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [ayConfig, identity, overview, trends] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberHeaderContext(userId),
    getOrganizationOverview('lifetime'),
    getOrganizationTrends('lifetime'),
  ]);

  return (
    <WorkspaceAnalyticsClient
      userId={identity.id}
      fullName={identity.fullName}
      avatarUrl={identity.avatarUrl}
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialOverview={overview}
      initialTrends={trends}
    />
  );
}
