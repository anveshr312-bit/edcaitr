import fs from 'fs';
import path from 'path';
import { unstable_cache } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import defaultSiteContent from '../../data/siteContent.json';
import { createAdminClient, createSessionClient } from '../auth/authorization';
import { CACHE_TAGS } from '../cache/tags';
import { withSingleFlightCache } from '../cache/singleFlight';

export const SITE_CONTENT_ROW_ID = 'public_site_content';

const CONTENT_FILE = path.join(process.cwd(), 'src', 'data', 'siteContent.json');
const PUBLIC_FILE = path.join(process.cwd(), 'public', 'data', 'siteContent.json');

export type SiteContentPayload = typeof defaultSiteContent & {
  lastUpdated?: string;
};

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

const LEGACY_PARTNER_LOGO_MAP: Record<string, string> = {
  '/company logo/aiih logo (2).png': '/partners/aiih-foundation.png',
  '/company logo/tie logo.png': '/partners/tie-mp.png',
  '/company logo/Lead angels.webp': '/partners/lead-angels.webp',
  '/company logo/mp angel logo.jpg': '/partners/mp-angel-network.jpg',
  '/company logo/iiclogo.png': '/partners/iic-moe.png',
  '/company logo/headstart.png': '/partners/headstart.png',
};

/**
 * Merges stored CMS content onto bundled defaults so partial updates
 * never lose required structure or fallback keys.
 */
export function mergeSiteContent(
  incoming?: Record<string, unknown> | null,
  base: Record<string, unknown> = defaultSiteContent as unknown as Record<string, unknown>
): SiteContentPayload {
  const src = incoming && typeof incoming === 'object' ? incoming : {};
  const out: Record<string, unknown> = { ...base };

  for (const [key, val] of Object.entries(src)) {
    if (val === undefined) continue;
    const baseVal = out[key];
    if (isPlainObject(val) && isPlainObject(baseVal)) {
      out[key] = mergeSiteContent(val, baseVal);
    } else {
      out[key] = val;
    }
  }

  if (Array.isArray(out.partners)) {
    out.partners = out.partners.map((entry: any) =>
      entry && typeof entry === 'object' && typeof entry.logo === 'string' && LEGACY_PARTNER_LOGO_MAP[entry.logo]
        ? { ...entry, logo: LEGACY_PARTNER_LOGO_MAP[entry.logo] }
        : entry
    );
  }

  return out as SiteContentPayload;
}

async function writeSupabaseClient() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      return createAdminClient();
    } catch {
      // fall through to session client
    }
  }
  return createSessionClient();
}

function readPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && url) {
    try {
      return createAdminClient();
    } catch {
      // fall through to anon client
    }
  }
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY;
  if (url && anonKey) {
    return createSupabaseClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return null;
}

function readLocalContentFile(): Record<string, unknown> | null {
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      const raw = fs.readFileSync(CONTENT_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
    }
  } catch {
    // ignore local read errors
  }
  return null;
}

const fetchCachedSiteContent = unstable_cache(
  async (): Promise<SiteContentPayload> => {
    const localData = readLocalContentFile();

    try {
      const sb = readPublicSupabaseClient();
      if (sb) {
        const { data, error } = await sb
          .from('site_settings')
          .select('content')
          .eq('id', SITE_CONTENT_ROW_ID)
          .maybeSingle();

        if (!error && data?.content && typeof data.content === 'object') {
          const baseMerged = mergeSiteContent(localData);
          return mergeSiteContent(
            data.content as Record<string, unknown>,
            baseMerged as unknown as Record<string, unknown>
          );
        }
      }
    } catch {
      // Fallback gracefully to bundled JSON if Supabase or migration is unavailable
    }

    return mergeSiteContent(localData);
  },
  ['public-site-content-v1'],
  { revalidate: 60, tags: [CACHE_TAGS.SITE_CONTENT] }
);

export async function loadSiteContent(): Promise<SiteContentPayload> {
  return withSingleFlightCache('site-content', 30_000, () => fetchCachedSiteContent());
}

export interface SaveSiteContentResult {
  ok: boolean;
  persistedTo: 'supabase' | 'local' | 'supabase+local';
  warning?: string;
  data: SiteContentPayload;
}

export async function saveSiteContent(
  incoming: Record<string, unknown>,
  updatedBy?: string
): Promise<SaveSiteContentResult> {
  const existing = await loadSiteContent();
  const merged = mergeSiteContent(
    {
      ...incoming,
      lastUpdated: new Date().toISOString(),
    },
    existing as unknown as Record<string, unknown>
  );

  let savedToSupabase = false;
  let supabaseWarning: string | undefined;

  try {
    const sb = await writeSupabaseClient();
    if (sb) {
      const { error } = await sb.from('site_settings').upsert(
        {
          id: SITE_CONTENT_ROW_ID,
          content: merged,
          updated_by: updatedBy ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) {
        supabaseWarning = error.message;
      } else {
        savedToSupabase = true;
      }
    }
  } catch (err: unknown) {
    supabaseWarning = err instanceof Error ? err.message : 'Unable to reach Supabase.';
  }

  let savedToLocal = false;
  const serialized = JSON.stringify(merged, null, 2);

  try {
    if (fs.existsSync(path.dirname(CONTENT_FILE))) {
      fs.writeFileSync(CONTENT_FILE, serialized, 'utf8');
      savedToLocal = true;
    }
  } catch {
    // Expected on read-only production filesystems
  }

  try {
    const publicDir = path.dirname(PUBLIC_FILE);
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    fs.writeFileSync(PUBLIC_FILE, serialized, 'utf8');
    savedToLocal = true;
  } catch {
    // Expected on read-only production filesystems
  }

  if (!savedToSupabase && !savedToLocal) {
    throw new Error(
      supabaseWarning
        ? `Could not save site content (${supabaseWarning}). Apply migration 021_public_site_content.sql in Supabase first.`
        : 'No writable storage backend available for site content.'
    );
  }

  const persistedTo =
    savedToSupabase && savedToLocal
      ? 'supabase+local'
      : savedToSupabase
        ? 'supabase'
        : 'local';

  return {
    ok: true,
    persistedTo,
    warning: !savedToSupabase ? supabaseWarning : undefined,
    data: merged,
  };
}
