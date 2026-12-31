import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext, requireRole } from '../../../../lib/auth/authorization';

export async function POST(request: Request) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'director');
  if (authErr || !ctx) {
    return NextResponse.json(
      { error: authErr?.message ?? 'Director access required.' },
      { status: authErr?.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  if (!ctx.hasMfa) {
    return NextResponse.json(
      { error: 'Director actions require authenticator-app MFA verification for this session.' },
      { status: 403 }
    );
  }

  let body: { targetUserId?: string; enabled?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
  const enabled = Boolean(body.enabled);
  if (!targetUserId) {
    return NextResponse.json({ error: 'targetUserId is required.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('profiles')
    .update({ can_manage_cms: enabled })
    .eq('id', targetUserId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, targetUserId, can_manage_cms: enabled });
}
