import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const TOKEN_REFRESH_BUFFER_SEC = 240;

function extractAccessTokenFromCookies(request: NextRequest): {
  hasAuthCookie: boolean;
  accessToken: string | null;
} {
  const authCookies = request.cookies
    .getAll()
    .filter((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  if (authCookies.length === 0) {
    return { hasAuthCookie: false, accessToken: null };
  }

  try {
    let raw = authCookies.map((c) => c.value).join('');
    if (raw.startsWith('base64-')) {
      const b64 = raw.slice(7).replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(padded);
      const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      raw = new TextDecoder().decode(bytes);
    } else if (raw.startsWith('%')) {
      raw = decodeURIComponent(raw);
    }

    if (raw.startsWith('{') || raw.startsWith('[')) {
      const parsed = JSON.parse(raw);
      const token =
        typeof parsed?.access_token === 'string'
          ? parsed.access_token
          : Array.isArray(parsed) && typeof parsed[0] === 'string'
            ? parsed[0]
            : null;
      return { hasAuthCookie: true, accessToken: token };
    }

    return { hasAuthCookie: true, accessToken: raw.split('.').length === 3 ? raw : null };
  } catch {
    return { hasAuthCookie: true, accessToken: null };
  }
}

function isTokenStillFresh(jwt: string | null): boolean {
  if (!jwt) return false;
  const parts = jwt.split('.');
  if (parts.length !== 3) return false;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp - Math.floor(Date.now() / 1000) > TOKEN_REFRESH_BUFFER_SEC;
  } catch {
    return false;
  }
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Fast-path: anonymous visitors and users whose JWT still has > 4 min lifetime
  // skip the middleware remote auth round-trip completely (protected pages still verify JWTs server-side).
  const { hasAuthCookie, accessToken } = extractAccessTokenFromCookies(request);
  if (!hasAuthCookie || isTokenStillFresh(accessToken)) {
    return supabaseResponse;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh expiring session cookies
  await supabase.auth.getUser();

  return supabaseResponse;
}
