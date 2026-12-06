import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberEventHistory,
  getMemberJourneySummary,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceJourneyClient } from './WorkspaceJourneyClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceJourneyPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [ayConfig, journey, events] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberJourneySummary(userId, 'lifetime'),
    getMemberEventHistory(userId, 'lifetime'),
  ]);

  return (
    <WorkspaceJourneyClient
      userId={userId}
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialJourney={journey}
      initialEvents={events}
    />
  );
}
