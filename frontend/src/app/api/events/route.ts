import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { CACHE_TAGS, invalidateCacheTags } from '../../../lib/cache/tags';
import { createAdminClient, getUserContext, requireRole } from '../../../lib/auth/authorization';
import { encodeEventFoodConfig, type EventFoodConfig } from '../../../lib/events/foodCoupons';

export async function POST(request: Request) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  let body: {
    title?: string;
    slug?: string;
    summary?: string;
    description?: string;
    venue?: string;
    starts_at?: string;
    ends_at?: string;
    status?: string;
    is_paid?: boolean;
    fee_amount?: number | null;
    upi_id?: string;
    upi_qr_ref?: string;
    poster_ref?: string;
    max_capacity?: number | null;
    spoc_ids?: string[];
    food_coupon_config?: EventFoodConfig;
    parent_event_id?: string | null;
    event_kind?: 'standalone' | 'flagship' | 'sub_event';
    day_number?: number | null;
    access_mode?: 'included_in_parent' | 'separate_registration';
    lead_user_id?: string | null;
    enabled_modules?: Record<string, boolean>;
    outcome_status?: 'scheduled' | 'conducted' | 'cancelled' | 'postponed';
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const title = body.title?.trim() ?? '';
  const slug = (body.slug?.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  const spocIds = Array.from(
    new Set([
      ctx!.id,
      ...(Array.isArray(body.spoc_ids) ? body.spoc_ids.filter(Boolean) : []),
    ])
  );

  if (!title || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json(
      { error: 'Valid event title and URL slug (lowercase alphanumeric and hyphens) are required.' },
      { status: 400 }
    );
  }

  if (body.is_paid && (!body.fee_amount || Number(body.fee_amount) <= 0)) {
    return NextResponse.json(
      { error: 'Paid events require a positive fee amount.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: eventId, error } = await admin.rpc('create_event_with_spoc', {
    p_slug: slug,
    p_title: title,
    p_summary: body.summary ?? '',
    p_description: body.description ?? '',
    p_venue: body.venue ?? '',
    p_starts_at: body.starts_at || null,
    p_ends_at: body.ends_at || null,
    p_status: body.status === 'draft' ? 'draft' : 'published',
    p_is_paid: Boolean(body.is_paid),
    p_fee_amount: body.is_paid ? Number(body.fee_amount) : null,
    p_upi_id: body.upi_id ?? '',
    p_upi_qr_ref: body.upi_qr_ref ?? '',
    p_poster_ref: body.poster_ref ?? '',
    p_max_capacity: body.max_capacity ? Number(body.max_capacity) : null,
    p_spoc_ids: spocIds,
    p_creator_id: ctx!.id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (eventId) {
    try {
      const updatePayload: Record<string, unknown> = {
        planning_stage: body.status === 'draft' ? 'concept' : 'marketing_ready',
        planning_progress: body.status === 'draft' ? 20 : 60,
      };
      if (body.food_coupon_config) {
        updatePayload.published_social_links = encodeEventFoodConfig(body.food_coupon_config, []);
      }
      if (body.parent_event_id !== undefined) {
        updatePayload.parent_event_id = body.parent_event_id || null;
      }
      if (body.event_kind && ['standalone', 'flagship', 'sub_event'].includes(body.event_kind)) {
        updatePayload.event_kind = body.event_kind;
      }
      if (body.day_number !== undefined) {
        updatePayload.day_number = body.day_number !== null ? Number(body.day_number) : null;
      }
      if (body.access_mode && ['included_in_parent', 'separate_registration'].includes(body.access_mode)) {
        updatePayload.access_mode = body.access_mode;
      }
      if (body.lead_user_id !== undefined) {
        updatePayload.lead_user_id = body.lead_user_id || null;
      }
      if (body.enabled_modules && typeof body.enabled_modules === 'object') {
        updatePayload.enabled_modules = body.enabled_modules;
      }
      if (body.outcome_status && ['scheduled', 'conducted', 'cancelled', 'postponed'].includes(body.outcome_status)) {
        updatePayload.outcome_status = body.outcome_status;
      }
      await admin.from('events').update(updatePayload).eq('id', eventId);
    } catch (saveErr) {
      console.warn('Failed to initialize event calendar/coupon config:', saveErr);
    }
  }

  invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.ANALYTICS, CACHE_TAGS.WORKSPACE_LOOKUPS);
  revalidatePath('/');
  revalidatePath('/events');
  revalidatePath('/workspace');
  revalidatePath('/workspace/events');
  revalidatePath('/workspace/calendar');

  return NextResponse.json({ ok: true, id: eventId, slug });
}
