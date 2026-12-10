import { NextResponse } from 'next/server';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../../lib/cache/tags';
import { createAdminClient, createSessionClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';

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

  const { id } = await context.params;
  let body: {
    team_code?: string;
    title?: string;
    brief?: string;
    deliverable_spec?: string;
    assignee_id?: string | null;
    due_at?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const title = body.title?.trim() ?? '';
  if (!title || !body.team_code) {
    return NextResponse.json({ error: 'title and team_code are required.' }, { status: 400 });
  }

  const supabase = await createSessionClient();
  if (!supabase) return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });

  if (body.assignee_id) {
    const { data: canManage } = await supabase.rpc('can_manage_event', {
      p_event_id: id,
      p_user_id: ctx!.id,
    });
    if (canManage) {
      const admin = createAdminClient();
      const { data: existingMember } = await admin
        .from('event_team_members')
        .select('id')
        .eq('event_id', id)
        .eq('user_id', body.assignee_id)
        .maybeSingle();

      if (!existingMember) {
        await admin.from('event_team_members').insert({
          event_id: id,
          user_id: body.assignee_id,
          team_code: body.team_code,
          is_coordinator: false,
          assigned_by: ctx!.id,
        });
      }
    }
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      event_id: id,
      team_code: body.team_code,
      title,
      brief: body.brief?.trim() ?? '',
      deliverable_spec: body.deliverable_spec?.trim() || null,
      assignee_id: body.assignee_id || null,
      due_at: body.due_at || null,
      created_by: ctx!.id,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  invalidateCacheTags(CACHE_TAGS.ANALYTICS, CACHE_TAGS.NOTIFICATIONS);
  return NextResponse.json({ ok: true, task: data });
}
