import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import { syncAttendanceToGoogleSheet } from '../../../../../lib/integrations/googleSheets';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function getIstDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
}

function computeDayNumber(startsAt?: string | null, eventDayNumber?: number | null, overrideDay?: number | null): number {
  if (overrideDay && overrideDay > 0) return overrideDay;
  if (eventDayNumber && eventDayNumber > 0) return eventDayNumber;
  if (!startsAt) return 1;
  const startStr = getIstDateString(new Date(startsAt));
  const todayStr = getIstDateString();
  const diffDays = Math.floor((Date.parse(todayStr) - Date.parse(startStr)) / 86_400_000) + 1;
  return Math.max(1, diffDays);
}

// GET: Prefetch attendee roster for instant offline/low-network scanning at campus gates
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
  const admin = createAdminClient();
  const todayDate = getIstDateString();

  const { data: ev } = await admin
    .from('events')
    .select('id, parent_event_id, access_mode')
    .eq('id', eventId)
    .maybeSingle();

  const regEventIds =
    ev?.access_mode === 'included_in_parent' && ev.parent_event_id
      ? [eventId, ev.parent_event_id]
      : [eventId];

  const { data: registrations, error } = await admin
    .from('registrations')
    .select(`
      id,
      status,
      participant_category,
      organization,
      tickets(ticket_code, qr_token),
      profiles!user_id(full_name),
      attendance_logs(checked_in_at, event_id, attendance_date)
    `)
    .in('event_id', regEventIds)
    .eq('status', 'confirmed');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const attendees = (registrations ?? [])
    .map((r: any) => {
      const ticket = Array.isArray(r.tickets) ? r.tickets[0] : r.tickets;
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const attList = Array.isArray(r.attendance_logs) ? r.attendance_logs : r.attendance_logs ? [r.attendance_logs] : [];
      const att = attList.find((a: any) => a?.event_id === eventId && a?.attendance_date === todayDate);
      if (!ticket?.qr_token) return null;
      return {
        id: r.id,
        ticket_code: ticket.ticket_code,
        qr_token: ticket.qr_token,
        participant_name: prof?.full_name || 'Participant',
        participant_category: r.participant_category,
        organization: r.organization,
        status: r.status,
        checked_in: Boolean(att?.checked_in_at),
        checked_in_at: att?.checked_in_at || null,
      };
    })
    .filter(Boolean);

  return NextResponse.json({
    event_id: eventId,
    total: attendees.length,
    checked_in_count: attendees.filter((a: any) => a.checked_in).length,
    attendees,
  });
}

// POST: Allow any approved Core Team member, Advisor, or Director to scan & check in tickets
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
  let body: { qr_token?: string; day_number?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const rawInput = body.qr_token?.trim() ?? '';
  if (!rawInput) {
    return NextResponse.json({ error: 'QR token or ticket code is required.' }, { status: 400 });
  }

  const uuidMatch = rawInput.match(UUID_RE);
  const admin = createAdminClient();

  // 1. Verify event exists and is accepting check-ins
  const { data: event, error: evErr } = await admin
    .from('events')
    .select('id, status, google_sheet_id, starts_at, parent_event_id, access_mode, day_number')
    .eq('id', eventId)
    .maybeSingle();

  if (evErr || !event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  if (['closed', 'archived', 'cancelled'].includes(event.status)) {
    return NextResponse.json({ error: 'Event is closed. Check-ins are disabled.' }, { status: 409 });
  }

  // 2. Look up ticket either by UUID qr_token OR manual ticket_code (e.g. EC-XXXX)
  const ticketQuery = admin
    .from('tickets')
    .select('id, registration_id, event_id, ticket_code, qr_token');

  const allowedEventIds =
    event.access_mode === 'included_in_parent' && event.parent_event_id
      ? [eventId, event.parent_event_id]
      : [eventId];

  const { data: ticket, error: ticketErr } = uuidMatch
    ? await ticketQuery.eq('qr_token', uuidMatch[0]).maybeSingle()
    : await ticketQuery.in('event_id', allowedEventIds).ilike('ticket_code', rawInput).maybeSingle();

  if (ticketErr || !ticket) {
    return NextResponse.json({ error: 'Invalid ticket QR code or ticket code.' }, { status: 400 });
  }

  if (!allowedEventIds.includes(ticket.event_id)) {
    return NextResponse.json(
      { error: 'Wrong event: this ticket belongs to a different event.' },
      { status: 400 }
    );
  }

  // 3. Verify confirmed registration & fetch participant profile
  const { data: reg, error: regErr } = await admin
    .from('registrations')
    .select('id, user_id, status, participant_category, organization, profiles!user_id(full_name, college)')
    .eq('id', ticket.registration_id)
    .maybeSingle();

  if (regErr || !reg) {
    return NextResponse.json({ error: 'Registration record not found.' }, { status: 400 });
  }

  if (reg.status !== 'confirmed') {
    return NextResponse.json(
      { error: `Registration is ${reg.status} and cannot be checked in.` },
      { status: 400 }
    );
  }

  const prof = Array.isArray(reg.profiles) ? reg.profiles[0] : reg.profiles;
  const participantName = prof?.full_name || 'Participant';
  const organization = reg.organization || prof?.college || '';

  const attendanceDate = getIstDateString();
  const dayNumber = computeDayNumber(event.starts_at, event.day_number, body.day_number);

  // 4. Check existing attendance for this event + date
  const { data: existingAtt } = await admin
    .from('attendance_logs')
    .select('id, checked_in_at, day_number, attendance_date')
    .eq('registration_id', reg.id)
    .eq('event_id', eventId)
    .eq('attendance_date', attendanceDate)
    .maybeSingle();

  if (existingAtt) {
    return NextResponse.json(
      {
        error: `Already checked in for Day ${existingAtt.day_number ?? dayNumber} at ${new Date(existingAtt.checked_in_at).toLocaleTimeString('en-IN')}.`,
        already_checked_in: true,
        checked_in_at: existingAtt.checked_in_at,
        day_number: existingAtt.day_number ?? dayNumber,
        attendance_date: existingAtt.attendance_date ?? attendanceDate,
        ticket_code: ticket.ticket_code,
        participant_name: participantName,
      },
      { status: 409 }
    );
  }

  // 5. Insert attendance log (unique index on registration_id, event_id, attendance_date prevents race duplicates)
  const { data: insertedAtt, error: insertErr } = await admin
    .from('attendance_logs')
    .insert({
      registration_id: reg.id,
      event_id: eventId,
      checked_in_by: ctx!.id,
      attendance_date: attendanceDate,
      day_number: dayNumber,
    })
    .select('id, checked_in_at, day_number, attendance_date')
    .single();

  if (insertErr) {
    if (insertErr.code === '23505') {
      const { data: dupAtt } = await admin
        .from('attendance_logs')
        .select('checked_in_at, day_number, attendance_date')
        .eq('registration_id', reg.id)
        .eq('event_id', eventId)
        .eq('attendance_date', attendanceDate)
        .maybeSingle();
      return NextResponse.json(
        {
          error: `Already checked in for Day ${dupAtt?.day_number ?? dayNumber}${dupAtt?.checked_in_at ? ` at ${new Date(dupAtt.checked_in_at).toLocaleTimeString('en-IN')}` : ''}.`,
          already_checked_in: true,
          checked_in_at: dupAtt?.checked_in_at ?? new Date().toISOString(),
          day_number: dupAtt?.day_number ?? dayNumber,
          attendance_date: dupAtt?.attendance_date ?? attendanceDate,
          ticket_code: ticket.ticket_code,
          participant_name: participantName,
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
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
    day_number: insertedAtt.day_number ?? dayNumber,
    attendance_date: insertedAtt.attendance_date ?? attendanceDate,
    message: `Checked in for Day ${insertedAtt.day_number ?? dayNumber}`,
    ticket_code: ticket.ticket_code,
    participant_name: participantName,
    participant_category: reg.participant_category,
    organization,
    sheets_synced: sheetSync.synced,
    sheets_note: sheetSync.reason ?? null,
  });
}
