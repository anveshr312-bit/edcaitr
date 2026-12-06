import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberEventHistory,
  getMemberHeaderContext,
  getMemberJourneySummary,
} from '../../../lib/analytics/serverAnalytics';
import { WorkspaceJourneyClient } from './WorkspaceJourneyClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceJourneyPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [ayConfig, identity, journey, events] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberHeaderContext(userId),
    getMemberJourneySummary(userId, 'lifetime'),
    getMemberEventHistory(userId, 'lifetime'),
  ]);

  return (
    <WorkspaceJourneyClient
      userId={userId}
      fullName={identity.fullName}
      avatarUrl={identity.avatarUrl}
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialJourney={journey}
      initialEvents={events}
    />
  );
}
