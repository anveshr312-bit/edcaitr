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
    const { data } = await admin.rpc('get_approved_spoc_candidates');
    return ((data as SpocCandidateRow[]) ?? []).filter(
      (c) => c.role !== 'director' && c.role !== 'advisor'
    );
  },
  ['workspace-spoc-candidates-v1'],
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
