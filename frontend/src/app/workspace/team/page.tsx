import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import { getImageKitUrl } from '../../../lib/media/imagekit';
import { WorkspaceTeamClient, type WorkspaceTeamMember } from './WorkspaceTeamClient';

export const dynamic = 'force-dynamic';

export default async function WorkspaceTeamPage() {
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

  const [identity, { data: memberships }, { data: spocRows }, { data: squadRows }, pendingAppsRes] =
    await Promise.all([
      getMemberHeaderContext(user.id),
      admin
        .from('org_memberships')
        .select(`
          id, user_id, role, status, effective_from,
          profiles!user_id (full_name, designation, college, domain, avatar_ref, linkedin_url, bio)
        `)
        .eq('status', 'approved')
        .is('effective_until', null)
        .order('role', { ascending: true }),
      admin.from('event_spocs').select('user_id, event_id'),
      admin.from('event_team_members').select('user_id, event_id, team_code'),
      isLeader
        ? admin
            .from('applications')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pending')
            .is('reviewed_at', null)
        : Promise.resolve({ count: 0 }),
    ]);

  const eventsMap = new Map<string, Set<string>>();
  const squadsMap = new Map<string, Set<string>>();

  for (const row of spocRows ?? []) {
    const uid = String(row.user_id);
    if (!eventsMap.has(uid)) eventsMap.set(uid, new Set());
    eventsMap.get(uid)!.add(String(row.event_id));
  }
  for (const row of squadRows ?? []) {
    const uid = String(row.user_id);
    if (!eventsMap.has(uid)) eventsMap.set(uid, new Set());
    eventsMap.get(uid)!.add(String(row.event_id));
    if (!squadsMap.has(uid)) squadsMap.set(uid, new Set());
    squadsMap.get(uid)!.add(`${row.event_id}:${row.team_code}`);
  }

  const roleRank: Record<string, number> = { director: 0, advisor: 1, core_team: 2 };

  const normalized: WorkspaceTeamMember[] = (memberships ?? [])
    .map((m) => {
      const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
      const uid = String(m.user_id);
      const avatarRef = p?.avatar_ref ? String(p.avatar_ref) : null;
      return {
        id: String(m.id),
        userId: uid,
        role: (String(m.role) as 'director' | 'advisor' | 'core_team') || 'core_team',
        status: String(m.status || 'approved'),
        effectiveFrom: m.effective_from ? String(m.effective_from) : null,
        fullName: p?.full_name ? String(p.full_name) : 'Unnamed Member',
        designation: p?.designation ? String(p.designation) : null,
        domain: p?.domain ? String(p.domain) : null,
        college: p?.college ? String(p.college) : null,
        linkedinUrl: p?.linkedin_url ? String(p.linkedin_url) : null,
        avatarUrl: getImageKitUrl(avatarRef, 320),
        eventsCount: eventsMap.get(uid)?.size ?? 0,
        squadsCount: squadsMap.get(uid)?.size ?? 0,
      };
    })
    .sort((a, b) => {
      const ra = roleRank[a.role] ?? 3;
      const rb = roleRank[b.role] ?? 3;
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
