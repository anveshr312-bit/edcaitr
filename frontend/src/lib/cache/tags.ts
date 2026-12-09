import { revalidateTag } from 'next/cache';
import { clearSingleFlightKey } from './singleFlight';

export const CACHE_TAGS = {
  SITE_CONTENT: 'site-content',
  EVENTS: 'events',
  TEAM: 'team',
  ORG_ROLES: 'org-roles',
  ANALYTICS: 'analytics',
  NOTIFICATIONS: 'notifications',
  OPERATIONAL_TEAMS: 'operational-teams',
  WORKSPACE_LOOKUPS: 'workspace-lookups',
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/**
 * Safely expires Next.js Data Cache tags and in-process single-flight entries after a mutation.
 */
export function invalidateCacheTags(...tags: CacheTag[]) {
  for (const tag of new Set(tags)) {
    if (tag === CACHE_TAGS.SITE_CONTENT) clearSingleFlightKey('site-content');
    if (tag === CACHE_TAGS.EVENTS) clearSingleFlightKey('public-events');
    if (tag === CACHE_TAGS.TEAM) {
      clearSingleFlightKey('public-team');
      clearSingleFlightKey('staff-birthdays');
    }
    if (tag === CACHE_TAGS.NOTIFICATIONS) clearSingleFlightKey('public-announcements');
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside Next.js request/action context
    }
  }
}
