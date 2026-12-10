import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { createAdminClient } from '../auth/authorization';
import { CACHE_TAGS } from '../cache/tags';

export interface OperationalTeamRow {
  code: string;
  name: string;
  description: string | null;
  display_order: number;
}

export interface SpocCandidateRow {
  id: string;
  full_name: string;
  designation: string | null;
  role: string;
}

const fetchOperationalTeamsCached = unstable_cache(
  async (): Promise<OperationalTeamRow[]> => {
    const admin = createAdminClient();
    const { data } = await admin
      .from('operational_teams')
      .select('code, name, description, display_order')
      .order('display_order');
    return (data as OperationalTeamRow[]) ?? [];
  },
  ['workspace-operational-teams-v1'],
  { revalidate: 3600, tags: [CACHE_TAGS.OPERATIONAL_TEAMS] }
);

export const getCachedOperationalTeams = cache(async () =>
  fetchOperationalTeamsCached()
);

const fetchSpocCandidatesCached = unstable_cache(
  async (): Promise<SpocCandidateRow[]> => {
    const admin = createAdminClient();
    const todayIso = new Date().toISOString().slice(0, 10);
    const { data: memberships, error: memErr } = await admin
      .from('org_memberships')
      .select('user_id, role, effective_until')
      .eq('status', 'approved')
      .eq('role', 'core_team');

    if (memErr || !memberships || memberships.length === 0) return [];

    const activeMemberships = memberships.filter(
      (row) => !row.effective_until || String(row.effective_until) > todayIso
    );
    const userIds = Array.from(new Set(activeMemberships.map((m) => String(m.user_id))));
    if (userIds.length === 0) return [];

    const { data: profiles } = await admin
      .from('profiles')
      .select('id, full_name, designation, email')
      .in('id', userIds);

    const profileMap = new Map(
      (profiles ?? []).map((p) => [String(p.id), p])
    );

    const byUser = new Map<string, SpocCandidateRow>();
    for (const row of activeMemberships) {
      const uid = String(row.user_id);
      if (byUser.has(uid)) continue;
      const p = profileMap.get(uid);
      const resolvedName =
        (p?.full_name ? String(p.full_name).trim() : '') ||
        (p?.email ? String(p.email).split('@')[0] : '') ||
        'Core Member';
      byUser.set(uid, {
        id: uid,
        full_name: resolvedName,
        designation: p?.designation ? String(p.designation) : null,
        role: String(row.role),
      });
    }

    return Array.from(byUser.values()).sort((a, b) =>
      a.full_name.localeCompare(b.full_name)
    );
  },
  ['workspace-spoc-candidates-v3'],
  { revalidate: 60, tags: [CACHE_TAGS.ORG_ROLES] }
);

export const getCachedSpocCandidates = cache(async () =>
  fetchSpocCandidatesCached()
);

const fetchWorkspaceEventsListCached = unstable_cache(
  async () => {
    const admin = createAdminClient();
    const { data } = await admin
      .from('events')
      .select('id, slug, title, status, starts_at, venue, is_paid, fee_amount')
      .order('created_at', { ascending: false })
      .limit(60);
    return data ?? [];
  },
  ['workspace-events-list-v1'],
  { revalidate: 20, tags: [CACHE_TAGS.EVENTS, CACHE_TAGS.WORKSPACE_LOOKUPS] }
);

export const getCachedWorkspaceEventsList = cache(async () =>
  fetchWorkspaceEventsListCached()
);

const fetchActiveScannerEventsCached = unstable_cache(
  async () => {
    const admin = createAdminClient();
    const { data } = await admin
      .from('events')
      .select('id, title, slug, status, starts_at, venue')
      .in('status', ['published', 'ongoing'])
      .order('starts_at', { ascending: true, nullsFirst: false })
      .limit(30);
    return (data ?? []).map((ev) => ({
      id: String(ev.id),
      title: String(ev.title),
      slug: String(ev.slug),
      status: String(ev.status),
      starts_at: ev.starts_at ? String(ev.starts_at) : null,
      venue: ev.venue ? String(ev.venue) : null,
    }));
  },
  ['workspace-active-scanner-events-v1'],
  { revalidate: 30, tags: [CACHE_TAGS.EVENTS] }
);

export const getCachedActiveScannerEvents = cache(async () =>
  fetchActiveScannerEventsCached()
);
