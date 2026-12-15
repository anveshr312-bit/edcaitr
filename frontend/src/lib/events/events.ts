import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { CACHE_TAGS } from '../cache/tags';
import { withSingleFlightCache } from '../cache/singleFlight';

function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('your-project-id')) return null;
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type EventStatus =
  | 'draft'
  | 'published'
  | 'ongoing'
  | 'wrap_up'
  | 'closed'
  | 'archived'
  | 'cancelled';

export interface PublicTeamMember {
  id: string;
  full_name: string;
  bio: string | null;
  designation: string | null;
  linkedin_url: string | null;
  avatar_ref: string | null;
  role: 'director' | 'advisor' | 'core_team';
  effective_from: string | null;
  display_order: number;
}

export interface PublicPastTeamMember {
  full_name: string;
  designation: string | null;
  linkedin_url: string | null;
  avatar_ref: string | null;
  role: 'director' | 'advisor' | 'core_team';
  effective_from: string | null;
  effective_until: string | null;
}

export interface PublicEvent {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string;
  venue: string | null;
  starts_at: string | null;
  ends_at: string | null;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  status: EventStatus;
  is_paid: boolean;
  fee_amount: number | null;
  poster_ref: string | null;
  max_capacity: number | null;
  cancellation_reason?: string | null;
  planning_stage?: string | null;
  parent_event_id?: string | null;
  event_kind?: 'standalone' | 'flagship' | 'sub_event';
  day_number?: number | null;
  access_mode?: 'included_in_parent' | 'separate_registration';
  sub_events_count?: number;
}

export interface PublicEventGuest {
  id: string;
  full_name: string;
  title: string | null;
  bio: string | null;
  linkedin_url: string | null;
  photo_ref: string | null;
  display_order: number;
}

export interface PublicEventHighlight {
  id: string;
  title: string;
  caption: string | null;
  media_type: 'image' | 'video';
  media_ref: string;
  display_order: number;
}

export interface PublicGalleryHighlight extends PublicEventHighlight {
  event_id: string;
  event_title: string;
  event_slug: string | null;
  event_starts_at: string | null;
  created_at: string;
}

export interface PublicEventManual {
  id: string;
  title: string;
  description: string | null;
  file_ref: string;
  file_size_kb: number | null;
}

let cachedEventsAll: { data: PublicEvent[]; timestamp: number } | null = null;
let cachedEventsActive: { data: PublicEvent[]; timestamp: number } | null = null;
let cachedTeamProfiles: { data: PublicTeamMember[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 30_000; // 30 seconds memory cache for lightning-fast loads

const fetchTeamProfilesCached = unstable_cache(
  async (): Promise<PublicTeamMember[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];
    const { data } = await supabase.rpc('get_public_team_profiles');
    if (data && data.length > 0) {
      return data as PublicTeamMember[];
    }

    let { data: directMembers, error: directErr } = await supabase
      .from('org_memberships')
      .select('user_id, role, effective_from, profiles!user_id(id, full_name, bio, designation, linkedin_url, avatar_ref, display_order, hide_from_directory)')
      .eq('status', 'approved')
      .in('role', ['director', 'advisor', 'core_team'])
      .is('effective_until', null);

    if (directErr && directErr.message?.toLowerCase().includes('hide_from_directory')) {
      const fb = await supabase
        .from('org_memberships')
        .select('user_id, role, effective_from, profiles!user_id(id, full_name, bio, designation, linkedin_url, avatar_ref, display_order)')
        .eq('status', 'approved')
        .in('role', ['director', 'advisor', 'core_team'])
        .is('effective_until', null);
      directMembers = fb.data as typeof directMembers;
    }

    if (directMembers && directMembers.length > 0) {
      return directMembers
        .filter((m: any) => {
          const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
          return !p?.hide_from_directory;
        })
        .map((m: any) => {
          const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
          return {
            id: p?.id ?? m.user_id,
            full_name: p?.full_name || 'Team Member',
            bio: p?.bio ?? null,
            designation: p?.designation ?? null,
            linkedin_url: p?.linkedin_url ?? null,
            avatar_ref: p?.avatar_ref ?? null,
            role: m.role as 'director' | 'advisor' | 'core_team',
            effective_from: m.effective_from ?? null,
            display_order: p?.display_order ?? 10,
          };
        });
    }

    return [];
  },
  ['public-team-profiles-v1'],
  { revalidate: 60, tags: [CACHE_TAGS.TEAM] }
);

export const getPublicTeamProfiles = cache(
  async (): Promise<PublicTeamMember[]> => {
    return withSingleFlightCache('public-team', CACHE_TTL_MS, async () => {
      const res = await fetchTeamProfilesCached();
      cachedTeamProfiles = { data: res, timestamp: Date.now() };
      return res;
    });
  }
);

const fetchPastTeamsCached = unstable_cache(
  async (): Promise<PublicPastTeamMember[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];
    const { data } = await supabase.rpc('get_public_past_teams');
    return (data as PublicPastTeamMember[]) ?? [];
  },
  ['public-past-teams-v1'],
  { revalidate: 120, tags: [CACHE_TAGS.TEAM] }
);

export const getPublicPastTeams = cache(
  async (): Promise<PublicPastTeamMember[]> => fetchPastTeamsCached()
);

const fetchPublicEventsCached = unstable_cache(
  async (includeArchived: boolean): Promise<PublicEvent[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];

    const statuses: EventStatus[] = includeArchived
      ? ['published', 'ongoing', 'wrap_up', 'closed', 'archived', 'cancelled']
      : ['published', 'ongoing', 'wrap_up', 'closed', 'cancelled'];

    const safeStatuses = includeArchived
      ? ['published', 'ongoing', 'wrap_up', 'closed', 'archived']
      : ['published', 'ongoing', 'wrap_up', 'closed'];

    let data: any = null;
    let error: any = null;

    try {
      const query = await supabase
        .from('events')
        .select('id, slug, title, summary, description, venue, starts_at, ends_at, registration_opens_at, registration_closes_at, status, is_paid, fee_amount, poster_ref, max_capacity, cancellation_reason, planning_stage, parent_event_id, event_kind, day_number, access_mode')
        .or('audience.eq.public,audience.is.null')
        .in('status', statuses)
        .order('starts_at', { ascending: false, nullsFirst: false });

      data = query.data;
      error = query.error;
    } catch (e: any) {
      error = e;
    }

    if (error) {
      try {
        const fallback = await supabase
          .from('events')
          .select('id, slug, title, summary, description, venue, starts_at, ends_at, registration_opens_at, registration_closes_at, status, is_paid, fee_amount, poster_ref, max_capacity')
          .or('audience.eq.public,audience.is.null')
          .in('status', safeStatuses)
          .order('starts_at', { ascending: false, nullsFirst: false });
        data = fallback.data;
        error = fallback.error;
      } catch (e: any) {
        error = e;
      }
    }

    if (error) {
      console.error('getPublicEvents query error:', error);
      return [];
    }

    const allEvents = (data as PublicEvent[]) ?? [];
    const subEventCounts = new Map<string, number>();
    for (const ev of allEvents) {
      if (ev.event_kind === 'sub_event' && ev.parent_event_id) {
        subEventCounts.set(
          ev.parent_event_id,
          (subEventCounts.get(ev.parent_event_id) ?? 0) + 1
        );
      }
    }

    return allEvents
      .filter((ev) => ev.event_kind !== 'sub_event')
      .map((ev) =>
        ev.event_kind === 'flagship'
          ? { ...ev, sub_events_count: subEventCounts.get(ev.id) ?? 0 }
          : ev
      );
  },
  ['public-events-list-v1'],
  { revalidate: 60, tags: [CACHE_TAGS.EVENTS] }
);

export const getPublicEvents = cache(
  async (includeArchived = false): Promise<PublicEvent[]> => {
    return withSingleFlightCache(
      `public-events:${includeArchived ? 'all' : 'active'}`,
      CACHE_TTL_MS,
      async () => {
        const result = await fetchPublicEventsCached(includeArchived);
        if (includeArchived) {
          cachedEventsAll = { data: result, timestamp: Date.now() };
        } else {
          cachedEventsActive = { data: result, timestamp: Date.now() };
        }
        return result;
      }
    );
  }
);

export const getPublicEventBySlug = cache(
  async (slug: string): Promise<{
    event: PublicEvent | null;
    guests: PublicEventGuest[];
    highlights: PublicEventHighlight[];
    manuals: PublicEventManual[];
    subEvents: PublicEvent[];
  }> => {
    const supabase = createPublicClient();
    if (!supabase) return { event: null, guests: [], highlights: [], manuals: [], subEvents: [] };

    let event: any = null;
    let error: any = null;

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);

    let queryBuilder = supabase
      .from('events')
      .select('id, slug, title, summary, description, venue, starts_at, ends_at, registration_opens_at, registration_closes_at, status, is_paid, fee_amount, poster_ref, max_capacity, cancellation_reason, planning_stage, parent_event_id, event_kind, day_number, access_mode')
      .in('status', ['published', 'ongoing', 'wrap_up', 'closed', 'archived', 'cancelled', 'draft']);

    queryBuilder = isUuid ? queryBuilder.or(`slug.eq.${slug},id.eq.${slug}`) : queryBuilder.eq('slug', slug);

    const query = await queryBuilder.maybeSingle();

    event = query.data;
    error = query.error;

    if (error) {
      try {
        let fallbackBuilder = supabase
          .from('events')
          .select('id, slug, title, summary, description, venue, starts_at, ends_at, registration_opens_at, registration_closes_at, status, is_paid, fee_amount, poster_ref, max_capacity')
          .in('status', ['published', 'ongoing', 'wrap_up', 'closed', 'archived', 'draft']);

        fallbackBuilder = isUuid ? fallbackBuilder.or(`slug.eq.${slug},id.eq.${slug}`) : fallbackBuilder.eq('slug', slug);

        const fallback = await fallbackBuilder.maybeSingle();
        event = fallback.data;
        error = fallback.error;
      } catch (e: any) {
        error = e;
      }
    }

    if (error) {
      console.error('getPublicEventBySlug query error for slug', slug, ':', error);
      return { event: null, guests: [], highlights: [], manuals: [], subEvents: [] };
    }

    if (!event) return { event: null, guests: [], highlights: [], manuals: [], subEvents: [] };

    const isFlagship = event.event_kind === 'flagship';

    const [{ data: guests }, { data: highlights }, { data: manuals }, subEventsRes] = await Promise.all([
      supabase.rpc('get_public_event_guests', { p_event_id: event.id }),
      supabase.rpc('get_public_event_highlights', { p_event_id: event.id }),
      supabase.rpc('get_public_event_manuals', { p_event_id: event.id }),
      isFlagship
        ? supabase
            .from('events')
            .select('id, slug, title, summary, description, venue, starts_at, ends_at, registration_opens_at, registration_closes_at, status, is_paid, fee_amount, poster_ref, max_capacity, cancellation_reason, planning_stage, parent_event_id, event_kind, day_number, access_mode')
            .eq('parent_event_id', event.id)
            .or('audience.eq.public,audience.is.null')
            .in('status', ['published', 'ongoing', 'wrap_up', 'closed', 'archived', 'cancelled'])
            .order('day_number', { ascending: true, nullsFirst: false })
            .order('starts_at', { ascending: true, nullsFirst: false })
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const subEvents = (subEventsRes?.data as PublicEvent[]) ?? [];
    let mergedHighlights = (highlights as PublicEventHighlight[]) ?? [];

    if (isFlagship && subEvents.length > 0) {
      const subIds = subEvents.map((s) => s.id);
      const { data: subHighlights } = await supabase
        .from('event_highlights')
        .select('id, title, caption, media_type, media_ref, display_order')
        .in('event_id', subIds)
        .eq('is_published', true)
        .order('display_order', { ascending: true });

      if (Array.isArray(subHighlights) && subHighlights.length > 0) {
        const seen = new Set(mergedHighlights.map((h) => h.id));
        for (const h of subHighlights as PublicEventHighlight[]) {
          if (!seen.has(h.id)) {
            seen.add(h.id);
            mergedHighlights.push(h);
          }
        }
      }
    }

    return {
      event: event as PublicEvent,
      guests: (guests as PublicEventGuest[]) ?? [],
      highlights: mergedHighlights,
      manuals: (manuals as PublicEventManual[]) ?? [],
      subEvents,
    };
  }
);

const fetchPublicEventTracksCached = unstable_cache(
  async (eventId: string): Promise<{ id: string; title: string }[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('event_tracks')
      .select('id,title')
      .eq('event_id', eventId)
      .order('title');
    if (error || !data) return [];
    return data as { id: string; title: string }[];
  },
  ['public-event-tracks-v1'],
  { revalidate: 60, tags: [CACHE_TAGS.EVENTS] }
);

export const getPublicEventTracks = cache(
  async (eventId: string): Promise<{ id: string; title: string }[]> =>
    fetchPublicEventTracksCached(eventId)
);

const fetchPublicGalleryHighlightsCached = unstable_cache(
  async (): Promise<PublicGalleryHighlight[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];

    try {
      const { data, error } = await supabase
        .from('event_highlights')
        .select(
          'id, event_id, title, caption, media_type, media_ref, display_order, created_at, events!inner(title, slug, starts_at, status, audience)'
        )
        .eq('is_published', true)
        .in('events.status', ['published', 'ongoing', 'wrap_up', 'closed', 'archived'])
        .or('audience.eq.public,audience.is.null', { referencedTable: 'events' })
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(36);

      if (!error && Array.isArray(data)) {
        return data.map((row: any) => {
          const ev = Array.isArray(row.events) ? row.events[0] : row.events;
          return {
            id: row.id,
            event_id: row.event_id,
            title: row.title,
            caption: row.caption ?? null,
            media_type: row.media_type === 'video' ? 'video' : 'image',
            media_ref: row.media_ref,
            display_order: row.display_order ?? 0,
            created_at: row.created_at ?? '',
            event_title: ev?.title ?? 'EDC Acropolis Event',
            event_slug: ev?.slug ?? null,
            event_starts_at: ev?.starts_at ?? null,
          } satisfies PublicGalleryHighlight;
        });
      }
    } catch {
      // Fall through to RPC fallback when service role is unavailable
    }

    // Fallback via SECURITY DEFINER per-event RPC if direct join is restricted by RLS
    try {
      const events = await fetchPublicEventsCached(true);
      const activeEvents = events.filter((ev) => ev.status !== 'cancelled').slice(0, 12);
      const perEvent = await Promise.all(
        activeEvents.map(async (ev) => {
          const { data } = await supabase.rpc('get_public_event_highlights', {
            p_event_id: ev.id,
          });
          return ((data as PublicEventHighlight[]) ?? []).map((h) => ({
            ...h,
            event_id: ev.id,
            event_title: ev.title,
            event_slug: ev.slug ?? null,
            event_starts_at: ev.starts_at ?? null,
            created_at: '',
          }));
        })
      );
      return perEvent
        .flat()
        .sort((a, b) => a.display_order - b.display_order)
        .slice(0, 36);
    } catch {
      return [];
    }
  },
  ['public-gallery-highlights-v1'],
  { revalidate: 60, tags: [CACHE_TAGS.EVENTS] }
);

export const getPublicGalleryHighlights = cache(
  async (): Promise<PublicGalleryHighlight[]> => {
    return withSingleFlightCache(
      'public-events:gallery-highlights',
      CACHE_TTL_MS,
      () => fetchPublicGalleryHighlightsCached()
    );
  }
);
