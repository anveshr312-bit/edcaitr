import { requireWorkspacePageAuth } from '../../lib/analytics/workspacePageAuth';
import {
  getAcademicYearsConfig,
  getMemberContributions,
  getMemberEventHistory,
  getMemberHeaderContext,
  getMemberJourneySummary,
  getOrganizationOverview,
  getOrganizationTrends,
} from '../../lib/analytics/serverAnalytics';
import { getCachedWorkspaceEventsList } from '../../lib/workspace/lookups';
import { WorkspaceHubClient } from '../../components/workspace/WorkspaceHubClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceHomePage() {
  const { userId, supabase } = await requireWorkspacePageAuth();
  const initialAy = 'lifetime';

  const [
    ayConfig,
    identity,
    overview,
    trends,
    journey,
    eventHistory,
    contributions,
    { data: myTeamsData },
    { data: openTasksData },
    eventsData,
  ] = await Promise.all([
    getAcademicYearsConfig(),
    getMemberHeaderContext(userId),
    getOrganizationOverview(initialAy),
    getOrganizationTrends(initialAy),
    getMemberJourneySummary(userId, initialAy),
    getMemberEventHistory(userId, initialAy),
    getMemberContributions(userId, initialAy),
    supabase
      .from('event_team_members')
      .select('id, event_id, team_code, is_coordinator, operational_teams(name), events(id, title, starts_at)')
      .eq('user_id', userId)
      .limit(20),
    supabase
      .from('tasks')
      .select('id, event_id, team_code, title, status, blocker_note, due_at, events(title)')
      .neq('status', 'approved')
      .order('due_at', { ascending: true, nullsFirst: false })
      .limit(20),
    getCachedWorkspaceEventsList(),
  ]);

  const events = eventsData ?? [];
  const activeEvents = events.filter((e) => e.status === 'published' || e.status === 'ongoing');
  const draftEvents = events.filter((e) => e.status === 'draft');

  const openTasks = (openTasksData ?? []).map((t) => {
    const ev = Array.isArray(t.events) ? t.events[0] : t.events;
    return {
      id: t.id,
      event_id: t.event_id,
      team_code: t.team_code,
      title: t.title,
      status: t.status,
      blocker_note: t.blocker_note,
      eventTitle: ev?.title ?? 'Event',
    };
  });

  const myTeams = (myTeamsData ?? []).map((m) => {
    const ev = Array.isArray(m.events) ? m.events[0] : m.events;
    const team = Array.isArray(m.operational_teams) ? m.operational_teams[0] : m.operational_teams;
    return {
      id: m.id,
      event_id: m.event_id,
      team_code: m.team_code,
      team_name: team?.name ?? m.team_code,
      is_coordinator: m.is_coordinator,
      eventTitle: ev?.title ?? 'Event',
    };
  });

  return (
    <WorkspaceHubClient
      identity={identity}
      academicYears={ayConfig.years}
      currentAcademicYearCode={ayConfig.currentCode}
      initialAcademicYear={initialAy}
      initialOverview={overview}
      initialTrends={trends}
      initialJourney={journey}
      initialEventHistory={eventHistory}
      initialContributions={contributions}
      activeEvents={activeEvents}
      draftEventsCount={draftEvents.length}
      totalEventsCount={events.length}
      openTasks={openTasks}
      myTeams={myTeams}
    />
  );
}
