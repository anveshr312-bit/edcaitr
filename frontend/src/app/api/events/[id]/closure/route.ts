import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../../lib/cache/tags';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';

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
    action?: string;
    reason?: string;
    outcome?: 'conducted' | 'not_conducted' | 'cancelled';
    closeSubEvents?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.action || !['close', 'archive', 'reopen'].includes(body.action)) {
    return NextResponse.json({ error: 'Invalid closure action.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('transition_event_closure', {
    p_event_id: eventId,
    p_actor_id: ctx!.id,
    p_action: body.action,
    p_reason: body.reason ?? null,
  });

  if (error) {
    const status = error.message.includes('Only Event Leads') ? 403 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  if (body.action === 'close' && body.outcome && ['conducted', 'not_conducted', 'cancelled'].includes(body.outcome)) {
    try {
      await admin
        .from('events')
        .update({
          outcome: body.outcome,
          conducted_at: body.outcome === 'conducted' ? new Date().toISOString() : null,
          conducted_verified_by: ctx!.id,
        })
        .eq('id', eventId);
    } catch {
      // Non-fatal if migration 019 not yet applied
    }
  }

  if (body.action === 'close' && body.closeSubEvents === true) {
    try {
      const { data: childEvents } = await admin
        .from('events')
        .select('id')
        .eq('parent_event_id', eventId)
        .not('status', 'in', '("closed","archived","cancelled")');

      for (const child of childEvents ?? []) {
        await admin.rpc('transition_event_closure', {
          p_event_id: child.id,
          p_actor_id: ctx!.id,
          p_action: 'close',
          p_reason: body.reason ?? 'Closed with parent flagship event',
        });
      }
    } catch {
      // Non-fatal if migration 024 not yet applied
    }
  }

  invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.ANALYTICS, CACHE_TAGS.WORKSPACE_LOOKUPS);
  revalidatePath('/');
  revalidatePath('/events');
  revalidatePath('/workspace');
  revalidatePath('/workspace/events');
  return NextResponse.json({ ok: true, ...data });
}
