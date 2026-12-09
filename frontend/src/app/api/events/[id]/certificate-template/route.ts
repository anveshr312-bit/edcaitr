import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSessionClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../../lib/cache/tags';
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  normalizeCertificateLayout,
  type CertificateTemplateRecord,
} from '../../../../../lib/certificates/types';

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
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
  }

  const { data: canAccess } = await supabase.rpc('can_access_event_workspace', {
    p_event_id: eventId,
    p_user_id: ctx!.id,
  });
  if (!canAccess) {
    return NextResponse.json(
      { error: 'Only assigned workspace members or Event Leads can view this template.' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase
    .from('certificate_templates')
    .select('id, event_id, template_url, canvas_width, canvas_height, layout_config')
    .eq('event_id', eventId)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (!data) {
    return NextResponse.json({
      ok: true,
      template: null,
      event_id: eventId,
      template_url: '',
      canvas_width: 3000,
      canvas_height: 2121,
      layout_config: DEFAULT_CERTIFICATE_LAYOUT,
    });
  }

  const template: CertificateTemplateRecord = {
    id: data.id,
    event_id: data.event_id,
    template_url: data.template_url,
    canvas_width: data.canvas_width,
    canvas_height: data.canvas_height,
    layout_config: normalizeCertificateLayout(data.layout_config),
  };

  return NextResponse.json({
    ok: true,
    template,
    ...template,
  });
}

export async function PUT(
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
    template_url?: string;
    canvas_width?: number;
    canvas_height?: number;
    layout_config?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const templateUrl = typeof body.template_url === 'string' ? body.template_url.trim() : '';
  if (!templateUrl || !/^(https?:\/\/|\/)/i.test(templateUrl)) {
    return NextResponse.json({ error: 'A valid template_url is required.' }, { status: 400 });
  }

  const canvasWidth = Math.round(Number(body.canvas_width ?? 3000));
  const canvasHeight = Math.round(Number(body.canvas_height ?? 2121));
  if (!Number.isFinite(canvasWidth) || canvasWidth <= 0 || !Number.isFinite(canvasHeight) || canvasHeight <= 0) {
    return NextResponse.json({ error: 'canvas_width and canvas_height must be positive integers.' }, { status: 400 });
  }

  const supabase = await createSessionClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
  }

  const { data: canManage } = await supabase.rpc('can_manage_event', {
    p_event_id: eventId,
    p_user_id: ctx!.id,
  });
  if (!canManage) {
    return NextResponse.json(
      { error: 'Only Event Leads (SPOCs), Advisors, or the Director can save certificate templates.' },
      { status: 403 }
    );
  }

  const normalizedLayout = normalizeCertificateLayout(body.layout_config);

  const { data, error } = await supabase
    .from('certificate_templates')
    .upsert(
      {
        event_id: eventId,
        template_url: templateUrl,
        canvas_width: canvasWidth,
        canvas_height: canvasHeight,
        layout_config: normalizedLayout,
        created_by: ctx!.id,
      },
      { onConflict: 'event_id' }
    )
    .select('id, event_id, template_url, canvas_width, canvas_height, layout_config')
    .single();

  if (error || !data) {
    const status = error?.message?.toLowerCase().includes('row-level security') ? 403 : 400;
    return NextResponse.json({ error: error?.message || 'Failed to save template.' }, { status });
  }

  invalidateCacheTags(CACHE_TAGS.EVENTS);
  revalidatePath('/events');
  revalidatePath('/portal/certificates');

  const template: CertificateTemplateRecord = {
    id: data.id,
    event_id: data.event_id,
    template_url: data.template_url,
    canvas_width: data.canvas_width,
    canvas_height: data.canvas_height,
    layout_config: normalizeCertificateLayout(data.layout_config),
  };

  return NextResponse.json({
    ok: true,
    template,
    ...template,
  });
}
