import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { CACHE_TAGS } from '../cache/tags';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AppRole = 'participant' | 'core_team' | 'advisor' | 'director';
export type MembershipStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'departed';

export interface UserContext {
  id: string;
  email: string | undefined;
  role: AppRole;
  hasMfa: boolean;
}

export interface AuthorizationError {
  code: 'unauthenticated' | 'forbidden' | 'mfa_required' | 'service_unavailable';
  message: string;
}

export type AuthResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AuthorizationError };

// ---------------------------------------------------------------------------
// Supabase clients
// ---------------------------------------------------------------------------

function createAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/** Browser-aware server client using the anon key + cookie session. */
export async function createSessionClient() {
  const cfg = createAnonClient();
  if (!cfg) return null;
  const cookieStore = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component — middleware handles cookie refresh
        }
      },
    },
  });
}

/**
 * Service-role admin client — NEVER exposed to the browser.
 * Only import this in server-only modules.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured. This must only be used in server-side code.');
  }
  return createSupabaseAdmin(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// ---------------------------------------------------------------------------
// Session resolution (cached per request, prefers local JWKS claim validation)
// ---------------------------------------------------------------------------

interface ResolvedSession {
  id: string;
  email: string | undefined;
  aal?: string;
}

const getSessionClaimsOrUser = cache(async (): Promise<ResolvedSession | null> => {
  const client = await createSessionClient();
  if (!client) return null;

  try {
    const authAny = client.auth as unknown as {
      getClaims?: () => Promise<{
        data: { claims: Record<string, unknown> } | null;
        error: unknown;
      }>;
    };
    if (typeof authAny.getClaims === 'function') {
      const { data: claimsData, error: claimsErr } = await authAny.getClaims();
      const claims = claimsData?.claims;
      if (!claimsErr && claims && typeof claims.sub === 'string' && claims.sub) {
        return {
          id: claims.sub,
          email: typeof claims.email === 'string' ? claims.email : undefined,
          aal: typeof claims.aal === 'string' ? claims.aal : undefined,
        };
      }
    }
  } catch {
    // Fall back to remote auth verification
  }

  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
});

export const getSessionAuth = getSessionClaimsOrUser;

/** Resolves the authenticated user for the current request. */
export const getUser = cache(async (): Promise<{ id: string; email: string | undefined } | null> => {
  const resolved = await getSessionClaimsOrUser();
  if (!resolved) return null;
  return { id: resolved.id, email: resolved.email };
});

const fetchCachedRoleByUserId = unstable_cache(
  async (userId: string): Promise<AppRole | null> => {
    try {
      const admin = createAdminClient();
      const today = new Date().toISOString().slice(0, 10);
      const { data: memberships } = await admin
        .from('org_memberships')
        .select('role, effective_from, effective_until')
        .eq('user_id', userId)
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      const active = (memberships ?? []).find((m) => {
        const fromOk = !m.effective_from || String(m.effective_from).slice(0, 10) <= today;
        const untilOk = !m.effective_until || String(m.effective_until).slice(0, 10) > today;
        return fromOk && untilOk;
      });

      if (active?.role) return active.role as AppRole;

      const adminUser = (await admin.auth.admin.getUserById(userId)).data?.user;
      const rawRole = adminUser?.user_metadata?.role;
      if (typeof rawRole === 'string') {
        const normalized = rawRole.toLowerCase().trim().replace(/[\s-]+/g, '_');
        if (['director', 'advisor', 'core_team'].includes(normalized)) {
          return normalized as AppRole;
        }
      }
      return 'participant';
    } catch {
      return null;
    }
  },
  ['auth-user-role-v1'],
  { revalidate: 30, tags: [CACHE_TAGS.ORG_ROLES] }
);

/** Resolves the user's highest active administrative role (cached per-request + short-TTL tag). */
export const getUserRole = cache(async (userId: string): Promise<AppRole> => {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const cached = await fetchCachedRoleByUserId(userId);
    if (cached) return cached;
  }

  const client = await createSessionClient();
  if (!client) return 'participant';

  // Fallback RPC check when service-role cache is unavailable
  try {
    const { data, error } = await client.rpc('get_user_role', { user_uuid: userId });
    if (!error && data) return data as AppRole;
  } catch {
    // Fall through
  }

  return 'participant';
});

/** Check whether the current user has completed TOTP/MFA. */
async function hasMfaVerified(): Promise<boolean> {
  const session = await getSessionClaimsOrUser();
  if (session?.aal === 'aal2') return true;
  const client = await createSessionClient();
  if (!client) return false;
  const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel === 'aal2';
}

// ---------------------------------------------------------------------------
// UserContext: full context for the calling user
// ---------------------------------------------------------------------------

export const getUserContext = cache(async (): Promise<UserContext | null> => {
  const user = await getUser();
  if (!user) return null;
  const [role, mfa] = await Promise.all([getUserRole(user.id), hasMfaVerified()]);
  return { id: user.id, email: user.email, role, hasMfa: mfa };
});

// ---------------------------------------------------------------------------
// Authorization gate functions
// ---------------------------------------------------------------------------

function roleRank(role: AppRole): number {
  const ranks: Record<AppRole, number> = {
    director: 3, advisor: 2, core_team: 1, participant: 0,
  };
  return ranks[role] ?? 0;
}

export function hasRole(ctx: UserContext, minimum: AppRole): boolean {
  return roleRank(ctx.role) >= roleRank(minimum);
}

/** Require a minimum role; returns AuthorizationError if not met. */
export function requireRole(ctx: UserContext | null, minimum: AppRole): AuthorizationError | null {
  if (!ctx) {
    return { code: 'unauthenticated', message: 'Authentication required.' };
  }
  if (!hasRole(ctx, minimum)) {
    return {
      code: 'forbidden',
      message: `This action requires ${minimum} access or above.`,
    };
  }
  return null;
}

/** Director actions additionally require MFA verification this session. */
export function requireDirectorMfa(ctx: UserContext | null): AuthorizationError | null {
  const roleErr = requireRole(ctx, 'director');
  if (roleErr) return roleErr;
  if (!ctx!.hasMfa) {
    return {
      code: 'mfa_required',
      message: 'Director actions require authenticator-app MFA verification for this session.',
    };
  }
  return null;
}

/** Server component redirect check: mandatory MFA for director on any administrative page. */
export function enforceDirectorMfaRedirect(ctx: UserContext | null): string | null {
  if (!ctx) return '/account';
  if (ctx.role === 'director' && !ctx.hasMfa) {
    return '/account/mfa?required=1';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Reusable route handler wrappers
// ---------------------------------------------------------------------------

/** Wraps a Next.js route handler with authentication + minimum role check. */
export function withAuth<T>(
  minimum: AppRole,
  handler: (ctx: UserContext, ...args: unknown[]) => Promise<T>
) {
  return async (...args: unknown[]): Promise<T | Response> => {
    const ctx = await getUserContext();
    const err = requireRole(ctx, minimum);
    if (err) {
      return Response.json({ error: err.message }, {
        status: err.code === 'unauthenticated' ? 401 : 403,
      });
    }
    return handler(ctx!, ...args);
  };
}

/** Wraps a Director-only route handler requiring MFA. */
export function withDirectorMfa<T>(
  handler: (ctx: UserContext, ...args: unknown[]) => Promise<T>
) {
  return async (...args: unknown[]): Promise<T | Response> => {
    const ctx = await getUserContext();
    const err = requireDirectorMfa(ctx);
    if (err) {
      return Response.json({ error: err.message }, {
        status: err.code === 'unauthenticated' ? 401 : err.code === 'mfa_required' ? 403 : 403,
      });
    }
    return handler(ctx!, ...args);
  };
}
