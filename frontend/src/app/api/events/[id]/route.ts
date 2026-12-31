import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../lib/cache/tags';
import { createAdminClient, createSessionClient, getUserContext, requireRole } from '../../../../lib/auth/authorization';
import { encodeEventFoodConfig } from '../../../../lib/events/foodCoupons';
import { fromDatetimeLocalIST } from '../../../../lib/events/datetime';

export async function PATCH(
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
  const supabase = await createSessionClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const allowedUpdates: Record<string, unknown> = {};
  const fields = [
    'title', 'summary', 'description', 'venue', 'starts_at', 'ends_at',
    'status', 'is_paid', 'fee_amount', 'upi_id', 'upi_qr_ref', 'poster_ref', 'max_capacity',
    'google_sheet_id', 'published_social_links', 'outcome', 'conducted_at', 'academic_year_code',
    'lead_user_id', 'enabled_modules', 'outcome_status', 'registration_closes_at',
  ];
  for (const f of fields) {
    if (f in body) allowedUpdates[f] = body[f];
  }

  if ('starts_at' in allowedUpdates && typeof allowedUpdates.starts_at === 'string') {
    allowedUpdates.starts_at = fromDatetimeLocalIST(allowedUpdates.starts_at);
  }
  if ('ends_at' in allowedUpdates && typeof allowedUpdates.ends_at === 'string') {
    allowedUpdates.ends_at = fromDatetimeLocalIST(allowedUpdates.ends_at);
  }

  const admin = createAdminClient();
  const SPOC_PROTECTED_FIELDS = new Set([
    'title', 'summary', 'description', 'venue', 'starts_at', 'ends_at',
    'status', 'is_paid', 'fee_amount', 'upi_id', 'upi_qr_ref',
    'max_capacity', 'outcome', 'outcome_status', 'registration_closes_at', 'lead_user_id',
  ]);
  const touchesSpocField = Object.keys(allowedUpdates).some((k) => SPOC_PROTECTED_FIELDS.has(k));
  let isSpocOrAbove = ctx!.role !== 'core_team';

  if (!isSpocOrAbove && touchesSpocField) {
    const { data: spocRow } = await admin
      .from('event_spocs')
      .select('id')
      .eq('event_id', id)
      .eq('user_id', ctx!.id)
      .maybeSingle();

    if (!spocRow) {
      return NextResponse.json(
        { error: 'Only an Event SPOC (or Advisor/Director) can update event details, status, or registration closing.' },
        { status: 403 }
      );
    }
    isSpocOrAbove = true;
  }

  let useAdminForPosterOnly = false;
  if ('poster_ref' in allowedUpdates && !isSpocOrAbove) {
    const { data: currentEvent } = await admin
      .from('events')
      .select('poster_ref')
      .eq('id', id)
      .maybeSingle();
    const existingPoster = currentEvent?.poster_ref ? String(currentEvent.poster_ref).trim() : '';
    const nextPoster = allowedUpdates.poster_ref ? String(allowedUpdates.poster_ref).trim() : '';

    if (existingPoster && nextPoster !== existingPoster) {
      const [{ data: spocRow }, { data: designRow }] = await Promise.all([
        admin.from('event_spocs').select('id').eq('event_id', id).eq('user_id', ctx!.id).maybeSingle(),
        admin
          .from('event_team_members')
          .select('id')
          .eq('event_id', id)
          .eq('user_id', ctx!.id)
          .eq('team_code', 'DESIGN')
          .maybeSingle(),
      ]);
      if (!spocRow && !designRow) {
        return NextResponse.json(
          { error: 'This thumbnail is already set. Only an Event SPOC, Advisor, Director, or assigned DESIGN squad member can change it.' },
          { status: 403 }
        );
      }
    }
    // Non-SPOC adding the first thumbnail or assigned DESIGN member replacing it
    if (Object.keys(allowedUpdates).length === 1) {
      useAdminForPosterOnly = true;
    }
  }
  if (body.outcome === 'conducted') {
    if (!body.conducted_at) allowedUpdates['conducted_at'] = new Date().toISOString();
    allowedUpdates['conducted_verified_by'] = ctx!.id;
  }

  if (body.food_coupon_config) {
    const { data: existing } = await supabase
      .from('events')
      .select('published_social_links')
      .eq('id', id)
      .maybeSingle();

    const encoded = encodeEventFoodConfig(
      body.food_coupon_config as any,
      existing?.published_social_links
    );
    allowedUpdates['published_social_links'] = encoded;
  }

  const writer = useAdminForPosterOnly ? admin : supabase;
  const { data, error } = await writer
    .from('events')
    .update(allowedUpdates)
    .eq('id', id)
    .select('id, status, poster_ref, starts_at, ends_at')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Event not found or you do not have permission to manage it.' }, { status: 403 });
  }

  invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.ANALYTICS, CACHE_TAGS.WORKSPACE_LOOKUPS);
  revalidatePath('/');
  revalidatePath('/events');
  revalidatePath('/workspace');
  revalidatePath('/workspace/events');
  revalidatePath('/workspace/calendar');

  return NextResponse.json({ ok: true, event: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'advisor');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  if (ctx!.role === 'director' && !ctx!.hasMfa) {
    return NextResponse.json(
      { error: 'Director actions require authenticator-app MFA verification for this session.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: existing, error: fetchError } = await admin
    .from('events')
    .select('id, slug')
    .eq('id', id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 400 });
  }
  if (!existing) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  const { error: deleteError } = await admin
    .from('events')
    .delete()
    .eq('id', id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 400 });
  }

  invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.ANALYTICS, CACHE_TAGS.WORKSPACE_LOOKUPS);
  revalidatePath('/');
  revalidatePath('/events');
  if (existing.slug) {
    revalidatePath(`/events/${existing.slug}`);
  }
  revalidatePath('/workspace');
  revalidatePath('/workspace/events');
  revalidatePath('/workspace/calendar');

  return NextResponse.json({ ok: true });
}
