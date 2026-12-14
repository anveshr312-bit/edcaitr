import { requireWorkspacePageAuth } from '../../lib/analytics/workspacePageAuth';
import { createAdminClient } from '../../lib/auth/authorization';
import {
  getAcademicYearsConfig,
  getMemberContributions,
  getMemberEventHistory,
  getMemberHeaderContext,
  getMemberJourneySummary,
  getOrganizationOverview,
  getOrganizationTrends,
  type MemberContributionsPayload,
  type PersonalJourneyMetrics,
} from '../../lib/analytics/serverAnalytics';
import { getCachedWorkspaceEventsList } from '../../lib/workspace/lookups';
import { WorkspaceHubClient } from '../../components/workspace/WorkspaceHubClient';

export const dynamic = 'force-dynamic';

const EMPTY_JOURNEY: PersonalJourneyMetrics = {
  userId: '',
  academicYear: 'lifetime',
  academicYearLabel: 'Lifetime',
  eventsAttended: null,
  eventsLed: 0,
  spocAssignments: 0,
  tasksCompleted: 0,
  tasksSubmitted: 0,
  tasksInProgress: 0,
  tasksTodo: 0,
  tasksTotal: 0,
  squadsJoined: 0,
  squadCodes: [],
  certificatesEarned: 0,
  eligibleAssignedEvents: 0,
  unrecordedEligibleEvents: 0,
  attendanceRatePct: null,
  attendanceTrackingStatus: 'no_records',
};

const EMPTY_CONTRIBUTIONS: MemberContributionsPayload = {
  userId: '',
  academicYear: 'lifetime',
  recentActivity: [],
  upcomingEvents: [],
  squadHistory: [],
  taskBreakdown: {
    approved: 0,
    submitted: 0,
    inProgress: 0,
    changesRequested: 0,
    todo: 0,
    total: 0,
  },
};

export default async function WorkspaceHomePage() {
  const { userId, supabase } = await requireWorkspacePageAuth();
  const initialAy = 'lifetime';
  const identity = await getMemberHeaderContext(userId);
  const isDirector = identity.role === 'director';
  const isAdvisor = identity.role === 'advisor';
  const admin = createAdminClient();

  const pendingAppsPromise = isDirector
    ? admin
        .from('applications')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .is('reviewed_at', null)
        .in('application_type', ['advisor_application', 'core_team_application', 'promotion_nomination'])
    : isAdvisor
      ? admin
          .from('applications')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
          .is('reviewed_at', null)
          .eq('application_type', 'core_team_application')
      : Promise.resolve({ count: 0 });

  const [
    ayConfig,
    overview,
    trends,
    eventsData,
    pendingAppsRes,
    journey,
    eventHistory,
    contributions,
    myTeamsRes,
    openTasksRes,
    mySpocRes,
    myLeadEventsRes,
  ] = await Promise.all([
    getAcademicYearsConfig(),
    getOrganizationOverview(initialAy),
    getOrganizationTrends(initialAy),
    getCachedWorkspaceEventsList(),
    pendingAppsPromise,
    isDirector ? Promise.resolve(EMPTY_JOURNEY) : getMemberJourneySummary(userId, initialAy),
    isDirector ? Promise.resolve([]) : getMemberEventHistory(userId, initialAy),
    isDirector ? Promise.resolve(EMPTY_CONTRIBUTIONS) : getMemberContributions(userId, initialAy),
    isDirector
      ? Promise.resolve({ data: [] as any[] })
      : supabase
          .from('event_team_members')
          .select('id, event_id, team_code, is_coordinator, operational_teams(name), events(id, title, starts_at)')
          .eq('user_id', userId)
          .limit(20),
    isDirector
      ? Promise.resolve({ data: [] as any[] })
      : supabase
          .from('tasks')
          .select('id, event_id, team_code, title, status, blocker_note, due_at, events(title)')
          .neq('status', 'approved')
          .order('due_at', { ascending: true, nullsFirst: false })
          .limit(20),
    isDirector
      ? Promise.resolve({ data: [] as any[] })
      : admin.from('event_spocs').select('event_id').eq('user_id', userId),
    isDirector
      ? Promise.resolve({ data: [] as any[] })
      : admin.from('events').select('id').eq('lead_user_id', userId),
  ]);

  const events = eventsData ?? [];
  const activeEvents = events.filter((e) => e.status === 'published' || e.status === 'ongoing');
  const draftEvents = events.filter((e) => e.status === 'draft');

  const assignedSet = new Set<string>();
  for (const row of myTeamsRes.data ?? []) {
    if (row.event_id) assignedSet.add(String(row.event_id));
  }
  for (const row of mySpocRes.data ?? []) {
    if (row.event_id) assignedSet.add(String(row.event_id));
  }
  for (const row of myLeadEventsRes.data ?? []) {
    if (row.id) assignedSet.add(String(row.id));
  }

  const openTasks = (openTasksRes.data ?? []).map((t: any) => {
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

  const myTeams = (myTeamsRes.data ?? []).map((m: any) => {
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
      pendingApplicationsCount={pendingAppsRes.count ?? 0}
      myAssignedEventIds={Array.from(assignedSet)}
    />
  );
}
