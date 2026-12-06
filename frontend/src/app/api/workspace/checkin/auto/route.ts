import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import { syncAttendanceToGoogleSheet } from '../../../../../lib/integrations/googleSheets';
import { redeemFoodCoupon } from '../../../../../lib/events/foodCouponsServer';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * GET /api/workspace/checkin/auto
 * Lists active scannable events for the scanner's Event Toggle Bar.
 */
export async function GET() {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  const admin = createAdminClient();
  const { data: events, error } = await admin
    .from('events')
    .select('id, title, slug, status, starts_at, venue')
    .in('status', ['published', 'ongoing'])
    .order('starts_at', { ascending: true, nullsFirst: false })
    .limit(40);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ events: events ?? [] });
}

/**
 * POST /api/workspace/checkin/auto
 * Automatically resolves which event a QR pass (or meal coupon) belongs to,
 * checks in / redeems against that respective event, and returns event metadata.
 */
export async function POST(request: Request) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr || !ctx) {
    return NextResponse.json(
      { error: authErr?.message ?? 'Authentication required.' },
      { status: authErr?.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  let body: { qr_token?: string; mode?: 'admission' | 'food'; expected_meal_type?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const rawInput = body.qr_token?.trim() ?? '';
  if (!rawInput) {
    return NextResponse.json({ error: 'QR token or ticket code is required.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const isCouponToken = rawInput.startsWith('EDC-COUPON:') || body.mode === 'food';

  // Handle food coupon auto-resolution
  if (isCouponToken) {
    let resolvedEventId: string | null = null;
    if (rawInput.startsWith('EDC-COUPON:')) {
      const { data: couponRow } = await admin
        .from('food_coupons')
        .select('registration_id, registrations!registration_id(event_id)')
        .eq('qr_token', rawInput)
        .maybeSingle();
      const regObj = couponRow?.registrations
        ? Array.isArray(couponRow.registrations)
          ? couponRow.registrations[0]
          : couponRow.registrations
        : null;
      if (regObj?.event_id) resolvedEventId = String(regObj.event_id);
    } else {
      const uuidMatch = rawInput.match(UUID_RE);
      const { data: ticketRow } = uuidMatch
        ? await admin.from('tickets').select('event_id').eq('qr_token', uuidMatch[0]).maybeSingle()
        : await admin.from('tickets').select('event_id').ilike('ticket_code', rawInput).maybeSingle();
      if (ticketRow?.event_id) resolvedEventId = String(ticketRow.event_id);
    }

    if (!resolvedEventId) {
      return NextResponse.json({ error: 'Could not resolve an event for this coupon.' }, { status: 400 });
    }

    const { data: event } = await admin
      .from('events')
      .select('id, title, slug, status, starts_at, venue')
      .eq('id', resolvedEventId)
      .maybeSingle();

    const validMealFilter =
      body.expected_meal_type &&
      ['all', 'breakfast', 'lunch', 'high_tea', 'dinner'].includes(body.expected_meal_type)
        ? (body.expected_meal_type as 'all' | 'breakfast' | 'lunch' | 'high_tea' | 'dinner')
        : undefined;

    const result = await redeemFoodCoupon(resolvedEventId, rawInput, ctx.id, validMealFilter);
    if (!result.ok) {
      const status = result.error === 'ALREADY_REDEEMED' ? 409 : 400;
      return NextResponse.json(
        {
          error:
            result.error === 'ALREADY_REDEEMED'
              ? `ALREADY REDEEMED: This ${result.meal_title} has already been used for ${result.participant_name}.`
              : result.error,
          meal_title: result.meal_title,
          participant_name: result.participant_name,
          redeemed_at: result.redeemed_at,
          is_already_redeemed: result.error === 'ALREADY_REDEEMED',
          event: event ?? null,
        },
        { status }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Meal redeemed successfully: ${result.meal_title} for ${result.participant_name}.`,
      meal_title: result.meal_title,
      participant_name: result.participant_name,
      event: event ?? null,
    });
  }

  // Handle admission QR pass / ticket code auto-resolution
  const uuidMatch = rawInput.match(UUID_RE);
  const ticketQuery = admin
    .from('tickets')
    .select('id, registration_id, event_id, ticket_code, qr_token');

  const { data: ticket, error: ticketErr } = uuidMatch
    ? await ticketQuery.eq('qr_token', uuidMatch[0]).maybeSingle()
    : await ticketQuery.ilike('ticket_code', rawInput).limit(1).maybeSingle();

  if (ticketErr || !ticket) {
    return NextResponse.json(
      { error: 'Invalid ticket QR code or ticket code across events.' },
      { status: 400 }
    );
  }

  const eventId = String(ticket.event_id);

  // Fetch resolved event metadata
  const { data: event, error: evErr } = await admin
    .from('events')
    .select('id, title, slug, status, starts_at, venue, google_sheet_id')
    .eq('id', eventId)
    .maybeSingle();

  if (evErr || !event) {
    return NextResponse.json({ error: 'Resolved event record not found.' }, { status: 404 });
  }

  const eventMeta = {
    id: event.id,
    title: event.title,
    slug: event.slug,
    status: event.status,
    starts_at: event.starts_at,
    venue: event.venue,
  };

  if (['closed', 'archived', 'cancelled'].includes(event.status)) {
    return NextResponse.json(
      { error: `${event.title} is ${event.status}. Check-ins are disabled.`, event: eventMeta },
      { status: 409 }
    );
  }

  // Verify confirmed registration
  const { data: reg, error: regErr } = await admin
    .from('registrations')
    .select('id, user_id, status, participant_category, organization, profiles!user_id(full_name, college)')
    .eq('id', ticket.registration_id)
    .maybeSingle();

  if (regErr || !reg) {
    return NextResponse.json({ error: 'Registration record not found.', event: eventMeta }, { status: 400 });
  }

  if (reg.status !== 'confirmed') {
    return NextResponse.json(
      { error: `Registration for ${event.title} is ${reg.status} and cannot be checked in.`, event: eventMeta },
      { status: 400 }
    );
  }

  const prof = Array.isArray(reg.profiles) ? reg.profiles[0] : reg.profiles;
  const participantName = prof?.full_name || 'Participant';
  const organization = reg.organization || prof?.college || '';

  // Check existing attendance
  const { data: existingAtt } = await admin
    .from('attendance_logs')
    .select('id, checked_in_at')
    .eq('registration_id', reg.id)
    .maybeSingle();

  if (existingAtt) {
    return NextResponse.json(
      {
        error: `Already checked in at ${new Date(existingAtt.checked_in_at).toLocaleTimeString('en-IN')}.`,
        already_checked_in: true,
        checked_in_at: existingAtt.checked_in_at,
        ticket_code: ticket.ticket_code,
        participant_name: participantName,
        event: eventMeta,
      },
      { status: 409 }
    );
  }

  // Atomic attendance insertion
  const { data: insertedAtt, error: insertErr } = await admin
    .from('attendance_logs')
    .insert({
      registration_id: reg.id,
      event_id: eventId,
      checked_in_by: ctx.id,
    })
    .select('id, checked_in_at')
    .single();

  if (insertErr) {
    if (insertErr.code === '23505') {
      const { data: dupAtt } = await admin
        .from('attendance_logs')
        .select('checked_in_at')
        .eq('registration_id', reg.id)
        .maybeSingle();
      return NextResponse.json(
        {
          error: `Already checked in${dupAtt?.checked_in_at ? ` at ${new Date(dupAtt.checked_in_at).toLocaleTimeString('en-IN')}` : ''}.`,
          already_checked_in: true,
          checked_in_at: dupAtt?.checked_in_at ?? new Date().toISOString(),
          ticket_code: ticket.ticket_code,
          participant_name: participantName,
          event: eventMeta,
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: insertErr.message, event: eventMeta }, { status: 400 });
  }

  const sheetSync = await syncAttendanceToGoogleSheet({
    attendanceId: insertedAtt.id,
    sheetId: event.google_sheet_id,
    ticketCode: ticket.ticket_code,
    participantName,
    category: reg.participant_category,
    organization,
    checkedInAt: insertedAtt.checked_in_at,
  });

  return NextResponse.json({
    ok: true,
    already_checked_in: false,
    attendance_id: insertedAtt.id,
    checked_in_at: insertedAtt.checked_in_at,
    ticket_code: ticket.ticket_code,
    participant_name: participantName,
    participant_category: reg.participant_category,
    organization,
    sheets_synced: sheetSync.synced,
    sheets_note: sheetSync.reason ?? null,
    event: eventMeta,
  });
}
