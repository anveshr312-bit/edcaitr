import { NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

let cachedDbProbe: { status: 'ok' | 'unconfigured' | 'degraded'; latencyMs: number; checkedAt: number } | null = null;
const PROBE_TTL_MS = 15_000;

async function checkDb(force = false) {
  const now = Date.now();
  if (!force && cachedDbProbe && now - cachedDbProbe.checkedAt < PROBE_TTL_MS) {
    return cachedDbProbe;
  }

  const startedAt = Date.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY;

  let status: 'ok' | 'unconfigured' | 'degraded' = 'unconfigured';
  if (url && key && !url.includes('your-project-id')) {
    try {
      const sb = createSupabaseClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await sb.from('events').select('id').limit(1);
      status = error ? 'degraded' : 'ok';
    } catch {
      status = 'degraded';
    }
  }

  cachedDbProbe = { status, latencyMs: Date.now() - startedAt, checkedAt: Date.now() };
  return cachedDbProbe;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const probeDb = searchParams.get('deep') === '1';

  const db = probeDb || cachedDbProbe
    ? await checkDb(probeDb)
    : { status: 'ok' as const, latencyMs: 0, checkedAt: Date.now() };

  const healthy = db.status !== 'degraded';
  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      db: db.status,
      dbProbeLatencyMs: db.latencyMs,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
