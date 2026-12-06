import { NextResponse } from 'next/server';
import {
  createAdminClient,
  createSessionClient,
  getUserContext,
  hasRole,
  requireRole,
} from '../../../../../lib/auth/authorization';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { id: eventId } = await context.params;
  const supabase = await createSessionClient();
  if (!supabase) return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });

  const { data, error } = await supabase
    .from('staff_event_attendance')
    .select('id, event_id, user_id, status, checked_in_at, source, note, profiles!user_id(full_name, designation)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.message?.toLowerCase().includes('does not exist')) {
      return NextResponse.json({ records: [], schemaPending: true });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ records: data ?? [], schemaPending: false });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { id: eventId } = await context.params;
  let body: {
    user_id?: string;
    status?: 'present' | 'excused' | 'absent';
    note?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.user_id || !body.status || !['present', 'excused', 'absent'].includes(body.status)) {
    return NextResponse.json(
      { error: 'user_id and valid status (present, excused, absent) are required.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  // Verify permission: advisor+ OR event SPOC
  let allowed = hasRole(ctx!, 'advisor');
  if (!allowed) {
    const { data: spoc } = await admin
      .from('event_spocs')
      .select('id')
      .eq('event_id', eventId)
      .eq('user_id', ctx!.id)
      .maybeSingle();
    allowed = Boolean(spoc);
  }

  if (!allowed) {
    return NextResponse.json(
      { error: 'Only Event SPOCs, Advisors, or Directors can record staff attendance.' },
      { status: 403 }
    );
  }

  const payload = {
    event_id: eventId,
    user_id: body.user_id,
    status: body.status,
    checked_in_at: body.status === 'present' ? new Date().toISOString() : null,
    recorded_by: ctx!.id,
    source: 'manual',
    note: body.note?.trim() || null,
  };

  const { data, error } = await admin
    .from('staff_event_attendance')
    .upsert(payload, { onConflict: 'event_id,user_id' })
    .select('id, event_id, user_id, status, checked_in_at, note')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, record: data });
}
