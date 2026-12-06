import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getOrganizationOverview,
  getOrganizationTrends,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceAnalyticsClient } from './WorkspaceAnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceAnalyticsPage() {
  await requireWorkspacePageAuth();

  const [ayConfig, overview, trends] = await Promise.all([
    getAcademicYearsConfig(),
    getOrganizationOverview('lifetime'),
    getOrganizationTrends('lifetime'),
  ]);

  return (
    <WorkspaceAnalyticsClient
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialOverview={overview}
      initialTrends={trends}
    />
  );
}
