import { NextResponse } from 'next/server';
import {
  getUserContext,
  hasRole,
  requireRole,
  type UserContext,
} from '../auth/authorization';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requireStaffAnalyticsAuth(): Promise<UserContext | NextResponse> {
  const ctx = await getUserContext();
  const err = requireRole(ctx, 'core_team');
  if (err || !ctx) {
    return NextResponse.json(
      { error: err?.message ?? 'Authentication required.' },
      { status: err?.code === 'unauthenticated' ? 401 : 403 }
    );
  }
  return ctx;
}

export function resolveMemberAnalyticsTarget(
  ctx: UserContext,
  requestedUserId: string | null
): string | NextResponse {
  if (!requestedUserId || requestedUserId === ctx.id) {
    return ctx.id;
  }
  if (!UUID_RE.test(requestedUserId)) {
    return NextResponse.json({ error: 'Invalid userId parameter.' }, { status: 400 });
  }
  if (!hasRole(ctx, 'advisor')) {
    return NextResponse.json(
      { error: 'Only Advisors or Directors can inspect another member dossier.' },
      { status: 403 }
    );
  }
  return requestedUserId;
}
