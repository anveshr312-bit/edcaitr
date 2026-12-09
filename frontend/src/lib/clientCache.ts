'use client';

import defaultSiteContent from '../data/siteContent.json';

const CONTENT_CACHE_KEY = 'edc_site_content_cache_v4';
const CONTENT_TS_KEY = 'edc_site_content_ts_v4';
const CONTENT_TTL_MS = 60_000;

let inMemoryContent: any = null;
let inMemoryContentTs = 0;
let inflightContentPromise: Promise<any> | null = null;

export function getCachedSiteContentSync(): any {
  if (inMemoryContent) return inMemoryContent;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(CONTENT_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          inMemoryContent = parsed;
          return parsed;
        }
      }
    } catch {}
  }
  return defaultSiteContent;
}

export async function fetchSiteContentCached(force = false): Promise<any> {
  const now = Date.now();

  if (!force && inMemoryContent && now - inMemoryContentTs < CONTENT_TTL_MS) {
    return inMemoryContent;
  }

  if (!force && typeof window !== 'undefined' && !inMemoryContent) {
    try {
      const raw = localStorage.getItem(CONTENT_CACHE_KEY);
      const ts = Number(localStorage.getItem(CONTENT_TS_KEY) || 0);
      if (raw && now - ts < CONTENT_TTL_MS) {
        inMemoryContent = JSON.parse(raw);
        inMemoryContentTs = ts;
        return inMemoryContent;
      }
    } catch {}
  }

  if (!force && inflightContentPromise) {
    return inflightContentPromise;
  }

  inflightContentPromise = fetch('/api/content', force ? { cache: 'no-store' } : undefined)
    .then(async (res) => {
      if (!res.ok) return getCachedSiteContentSync();
      const data = await res.json();
      if (data && typeof data === 'object') {
        inMemoryContent = data;
        inMemoryContentTs = Date.now();
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(CONTENT_CACHE_KEY, JSON.stringify(data));
            localStorage.setItem(CONTENT_TS_KEY, String(inMemoryContentTs));
          } catch {}
        }
        return data;
      }
      return getCachedSiteContentSync();
    })
    .catch(() => getCachedSiteContentSync())
    .finally(() => {
      inflightContentPromise = null;
    });

  return inflightContentPromise;
}

export function invalidateSiteContentCache(updated?: any) {
  inMemoryContent = updated ?? null;
  inMemoryContentTs = updated ? Date.now() : 0;
  if (typeof window !== 'undefined') {
    try {
      if (updated) {
        localStorage.setItem(CONTENT_CACHE_KEY, JSON.stringify(updated));
        localStorage.setItem(CONTENT_TS_KEY, String(inMemoryContentTs));
      } else {
        localStorage.removeItem(CONTENT_CACHE_KEY);
        localStorage.removeItem(CONTENT_TS_KEY);
      }
    } catch {}
  }
}

export interface AuthMeResponse {
  user: { id: string; email?: string } | null;
  role: string;
  profile: { full_name?: string | null; domain?: string | null } | null;
}

let inMemoryAuth: AuthMeResponse | null = null;
let inMemoryAuthTs = 0;
let inflightAuthPromise: Promise<AuthMeResponse> | null = null;
const AUTH_TTL_MS = 15_000;

export async function fetchAuthMeCached(force = false): Promise<AuthMeResponse> {
  const now = Date.now();
  if (!force && inMemoryAuth && now - inMemoryAuthTs < AUTH_TTL_MS) {
    return inMemoryAuth;
  }

  if (!force && inflightAuthPromise) {
    return inflightAuthPromise;
  }

  inflightAuthPromise = fetch('/api/auth/me')
    .then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        const result: AuthMeResponse = {
          user: data.user ?? null,
          role: data.role ?? 'participant',
          profile: data.profile ?? null,
        };
        inMemoryAuth = result;
        inMemoryAuthTs = Date.now();
        return result;
      }
      const empty: AuthMeResponse = { user: null, role: 'participant', profile: null };
      inMemoryAuth = empty;
      inMemoryAuthTs = Date.now();
      return empty;
    })
    .catch(() => inMemoryAuth ?? { user: null, role: 'participant', profile: null })
    .finally(() => {
      inflightAuthPromise = null;
    });

  return inflightAuthPromise;
}

export function invalidateAuthMeCache() {
  inMemoryAuth = null;
  inMemoryAuthTs = 0;
}

export interface NotificationsCachePayload {
  role: string;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    createdAt: string;
    eventId?: string | null;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    description: string;
    category: 'system' | 'recruitment' | 'task' | 'message' | 'event' | 'birthday';
    href: string;
    timestamp: string;
    unread: boolean;
  }>;
}

let inMemoryNotifs: NotificationsCachePayload | null = null;
let inMemoryNotifsTs = 0;
let inflightNotifsPromise: Promise<NotificationsCachePayload | null> | null = null;
const NOTIFS_TTL_MS = 30_000;

export function getCachedNotificationsSync(): NotificationsCachePayload | null {
  return inMemoryNotifs;
}

export async function fetchNotificationsCached(
  force = false
): Promise<NotificationsCachePayload | null> {
  const now = Date.now();
  if (!force && inMemoryNotifs && now - inMemoryNotifsTs < NOTIFS_TTL_MS) {
    return inMemoryNotifs;
  }

  if (!force && inflightNotifsPromise) {
    return inflightNotifsPromise;
  }

  inflightNotifsPromise = fetch('/api/notifications', force ? { cache: 'no-store' } : undefined)
    .then(async (res) => {
      if (!res.ok) return inMemoryNotifs;
      const data = (await res.json()) as NotificationsCachePayload;
      if (data && typeof data === 'object') {
        inMemoryNotifs = data;
        inMemoryNotifsTs = Date.now();
        return data;
      }
      return inMemoryNotifs;
    })
    .catch(() => inMemoryNotifs)
    .finally(() => {
      inflightNotifsPromise = null;
    });

  return inflightNotifsPromise;
}

export function invalidateNotificationsCache() {
  inMemoryNotifs = null;
  inMemoryNotifsTs = 0;
}
