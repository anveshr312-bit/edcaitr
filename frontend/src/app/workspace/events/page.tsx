import { Suspense } from 'react';
import { requireWorkspacePageAuth } from '../../../lib/analytics/workspacePageAuth';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import { getCachedWorkspaceEventsList } from '../../../lib/workspace/lookups';
import WorkspaceEventsClient from './WorkspaceEventsClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function WorkspaceEventsPage() {
  const { userId } = await requireWorkspacePageAuth();

  const [identity, events] = await Promise.all([
    getMemberHeaderContext(userId),
    getCachedWorkspaceEventsList(),
  ]);

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />
      <Suspense fallback={<div className="p-6 text-xs text-[#777570]">Loading events…</div>}>
        <WorkspaceEventsClient initialEvents={events ?? []} />
      </Suspense>
    </WorkspaceAmbientShell>
  );
}
