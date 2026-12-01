import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext } from '../../../../../lib/auth/authorization';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: reg } = await admin
    .from('registrations')
    .select('id, user_id, status')
    .eq('id', id)
    .maybeSingle();

  if (!reg) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (reg.user_id !== ctx.id && !['director', 'advisor', 'core_team'].includes(ctx.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data: att } = await admin
    .from('attendance_logs')
    .select('checked_in_at')
    .eq('registration_id', id)
    .maybeSingle();

  return NextResponse.json(
    {
      status: reg.status,
      checked_in: Boolean(att?.checked_in_at),
      checked_in_at: att?.checked_in_at ?? null,
    },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}
