import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import { getImageKitUrl } from '../../../lib/media/imagekit';
import { WorkspaceTeamClient, type WorkspaceAnchorMember } from './WorkspaceTeamClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceAnchorsPage() {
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

  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  const admin = createAdminClient();
  const isLeader = role === 'advisor' || role === 'director';

  // Fetch Advisors and Core Team ONLY (Directors intentionally excluded from Anchors roster)
  const [
    identity,
    { data: memberships },
    { data: spocRows },
    { data: squadRows },
    { data: certRows },
    tasksRes,
    pendingAppsRes,
  ] = await Promise.all([
    getMemberHeaderContext(user.id),
    admin
      .from('org_memberships')
      .select(`
        id, user_id, role, status, effective_from,
        profiles!user_id (full_name, designation, college, domain, avatar_ref, linkedin_url, bio, hide_from_directory, can_manage_cms)
      `)
      .in('role', ['advisor', 'core_team'])
      .eq('status', 'approved')
      .is('effective_until', null)
      .order('role', { ascending: true }),
    admin
      .from('event_spocs')
      .select('user_id, event_id, is_primary, events!event_id(id, title, starts_at)'),
    admin
      .from('event_team_members')
      .select('user_id, event_id, team_code, is_coordinator, events!event_id(id, title, starts_at)'),
    admin.from('certificates').select('user_id, id'),
    // Private task completions only fetched for Advisors/Directors or own user
    admin.from('tasks').select('assignee_id, status').eq('status', 'approved'),
    isLeader
      ? admin
          .from('applications')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
          .is('reviewed_at', null)
      : Promise.resolve({ count: 0 }),
  ]);

  const eventsMap = new Map<string, Set<string>>();
  const spocMap = new Map<string, Set<string>>();
  const squadsMap = new Map<string, Set<string>>();
  const coordMap = new Map<string, number>();
  const certMap = new Map<string, number>();
  const tasksMap = new Map<string, number>();
  const recentEventsMap = new Map<
    string,
    Map<string, { eventId: string; title: string; startsAt: string | null; roleLabel: string }>
  >();

  for (const row of spocRows ?? []) {
    const uid = String(row.user_id);
    const evId = String(row.event_id);
    const ev = Array.isArray(row.events) ? row.events[0] : row.events;
    if (!eventsMap.has(uid)) eventsMap.set(uid, new Set());
    eventsMap.get(uid)!.add(evId);
    if (!spocMap.has(uid)) spocMap.set(uid, new Set());
    spocMap.get(uid)!.add(evId);
    if (ev?.title) {
      if (!recentEventsMap.has(uid)) recentEventsMap.set(uid, new Map());
      recentEventsMap.get(uid)!.set(evId, {
        eventId: evId,
        title: String(ev.title),
        startsAt: ev.starts_at ? String(ev.starts_at) : null,
        roleLabel: row.is_primary ? 'Primary SPOC' : 'Event SPOC',
      });
    }
  }

  for (const row of squadRows ?? []) {
    const uid = String(row.user_id);
    const evId = String(row.event_id);
    const ev = Array.isArray(row.events) ? row.events[0] : row.events;
    if (!eventsMap.has(uid)) eventsMap.set(uid, new Set());
    eventsMap.get(uid)!.add(evId);
    if (!squadsMap.has(uid)) squadsMap.set(uid, new Set());
    squadsMap.get(uid)!.add(`${evId}:${row.team_code}`);
    if (row.is_coordinator) {
      coordMap.set(uid, (coordMap.get(uid) ?? 0) + 1);
    }
    if (ev?.title) {
      if (!recentEventsMap.has(uid)) recentEventsMap.set(uid, new Map());
      if (!recentEventsMap.get(uid)!.has(evId)) {
        recentEventsMap.get(uid)!.set(evId, {
          eventId: evId,
          title: String(ev.title),
          startsAt: ev.starts_at ? String(ev.starts_at) : null,
          roleLabel: row.is_coordinator ? `${row.team_code} Coordinator` : `${row.team_code} Squad`,
        });
      }
    }
  }

  for (const row of certRows ?? []) {
    const uid = String(row.user_id);
    certMap.set(uid, (certMap.get(uid) ?? 0) + 1);
  }

  for (const row of tasksRes.data ?? []) {
    if (!row.assignee_id) continue;
    const uid = String(row.assignee_id);
    tasksMap.set(uid, (tasksMap.get(uid) ?? 0) + 1);
  }

  const roleRank: Record<string, number> = { advisor: 0, core_team: 1 };

  const normalized: WorkspaceAnchorMember[] = (memberships ?? [])
    .filter((m) => {
      const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
      return !(p as { hide_from_directory?: boolean } | null)?.hide_from_directory;
    })
    .map((m) => {
      const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
      const uid = String(m.user_id);
      const avatarRef = p?.avatar_ref ? String(p.avatar_ref) : null;
      const canSeePrivateStats = isLeader || uid === user.id;

      const recentEvents = Array.from(recentEventsMap.get(uid)?.values() ?? [])
        .sort((a, b) => {
          const da = a.startsAt ? new Date(a.startsAt).getTime() : 0;
          const db = b.startsAt ? new Date(b.startsAt).getTime() : 0;
          return db - da;
        })
        .slice(0, 4);

      return {
        id: String(m.id),
        userId: uid,
        role: (String(m.role) as 'advisor' | 'core_team') || 'core_team',
        status: String(m.status || 'approved'),
        effectiveFrom: m.effective_from ? String(m.effective_from) : null,
        fullName: p?.full_name ? String(p.full_name) : 'Unnamed Member',
        designation: p?.designation ? String(p.designation) : null,
        domain: p?.domain ? String(p.domain) : null,
        college: p?.college ? String(p.college) : null,
        bio: p?.bio ? String(p.bio) : null,
        linkedinUrl: p?.linkedin_url ? String(p.linkedin_url) : null,
        avatarUrl: getImageKitUrl(avatarRef, 400),
        eventsCount: eventsMap.get(uid)?.size ?? 0,
        spocCount: spocMap.get(uid)?.size ?? 0,
        squadsCount: squadsMap.get(uid)?.size ?? 0,
        coordinatorCount: coordMap.get(uid) ?? 0,
        certsCount: certMap.get(uid) ?? 0,
        tasksApproved: canSeePrivateStats ? (tasksMap.get(uid) ?? 0) : null,
        canManageCms: Boolean((p as { can_manage_cms?: boolean } | null)?.can_manage_cms),
        recentEvents,
      };
    })
    .sort((a, b) => {
      const ra = roleRank[a.role] ?? 2;
      const rb = roleRank[b.role] ?? 2;
      if (ra !== rb) return ra - rb;
      return a.fullName.localeCompare(b.fullName);
    });

  return (
    <WorkspaceTeamClient
      members={normalized}
      currentUser={{
        id: identity.id,
        fullName: identity.fullName,
        avatarUrl: identity.avatarUrl,
        role,
      }}
      pendingApplicationsCount={pendingAppsRes.count ?? 0}
    />
  );
}
