import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import { syncAttendanceToGoogleSheet } from '../../../../../lib/integrations/googleSheets';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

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

  const { data: registrations, error } = await admin
    .from('registrations')
    .select(`
      id,
      status,
      participant_category,
      organization,
      tickets(ticket_code, qr_token),
      profiles!user_id(full_name),
      attendance_logs(checked_in_at)
    `)
    .eq('event_id', eventId)
    .eq('status', 'confirmed');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const attendees = (registrations ?? [])
    .map((r: any) => {
      const ticket = Array.isArray(r.tickets) ? r.tickets[0] : r.tickets;
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const att = Array.isArray(r.attendance_logs) ? r.attendance_logs[0] : r.attendance_logs;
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
  let body: { qr_token?: string };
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
    .select('id, status, google_sheet_id')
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

  const { data: ticket, error: ticketErr } = uuidMatch
    ? await ticketQuery.eq('qr_token', uuidMatch[0]).maybeSingle()
    : await ticketQuery.eq('event_id', eventId).ilike('ticket_code', rawInput).maybeSingle();

  if (ticketErr || !ticket) {
    return NextResponse.json({ error: 'Invalid ticket QR code or ticket code.' }, { status: 400 });
  }

  if (ticket.event_id !== eventId) {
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

  // 4. Check existing attendance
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
      },
      { status: 409 }
    );
  }

  // 5. Insert attendance log (unique constraint on registration_id prevents race duplicates)
  const { data: insertedAtt, error: insertErr } = await admin
    .from('attendance_logs')
    .insert({
      registration_id: reg.id,
      event_id: eventId,
      checked_in_by: ctx!.id,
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
    ticket_code: ticket.ticket_code,
    participant_name: participantName,
    participant_category: reg.participant_category,
    organization,
    sheets_synced: sheetSync.synced,
    sheets_note: sheetSync.reason ?? null,
  });
}
