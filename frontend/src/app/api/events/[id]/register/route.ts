import { after, NextResponse } from 'next/server';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../../lib/cache/tags';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import { sendTicketEmail } from '../../../../../lib/tickets/email';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'participant');
  if (authErr) {
    invalidateCacheTags(CACHE_TAGS.ANALYTICS, CACHE_TAGS.NOTIFICATIONS);
  return NextResponse.json({ error: authErr.message }, { status: 401 });
  }

  const { id: eventId } = await context.params;
  let body: {
    track_id?: string;
    participant_category?: string;
    organization?: string;
    payment_ref?: string;
    payment_proof_ref?: string;
    full_name?: string;
    phone?: string;
    college?: string;
    enrollment_no?: string;
    branch?: string;
    year_of_study?: string;
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const admin = createAdminClient();

  // Automatically save/update participant details into public.profiles
  // so the user never has to re-fill them for future events
  try {
    const profileUpdates: Record<string, string> = {};
    if (body.full_name?.trim()) profileUpdates.full_name = body.full_name.trim();
    if (body.phone?.trim()) profileUpdates.phone = body.phone.trim();
    if (body.college?.trim()) {
      profileUpdates.college = body.college.trim();
    } else if (body.organization?.trim() && body.participant_category === 'student') {
      profileUpdates.college = body.organization.trim();
    }
    if (body.enrollment_no?.trim()) profileUpdates.enrollment_no = body.enrollment_no.trim();
    if (body.branch?.trim()) profileUpdates.branch = body.branch.trim();
    if (body.year_of_study?.trim()) profileUpdates.year_of_study = body.year_of_study.trim();

    if (Object.keys(profileUpdates).length > 0) {
      await admin.from('profiles').update(profileUpdates).eq('id', ctx!.id);
    }
  } catch (err) {
    console.warn('[register] non-fatal profile sync error:', err);
  }

  // Build RPC arguments. Only include p_track_id if a track was selected,
  // ensuring backwards compatibility with databases that have the 6-parameter
  // register_for_event function and preventing PostgREST schema cache misses (PGRST202).
  const rpcArgs: Record<string, unknown> = {
    p_event_id: eventId,
    p_user_id: ctx!.id,
    p_category: body.participant_category ?? 'student',
    p_organization: body.organization ?? null,
    p_payment_ref: body.payment_ref ?? null,
    p_payment_proof_ref: body.payment_proof_ref ?? null,
  };

  if (body.track_id) {
    rpcArgs.p_track_id = body.track_id;
  }

  let { data, error } = await admin.rpc('register_for_event', rpcArgs);

  // If p_track_id was sent but the database only has the 6-parameter function signature (PGRST202),
  // retry without p_track_id so the participant is still registered successfully.
  if (error && (error.code === 'PGRST202' || error.message?.includes('schema cache')) && body.track_id) {
    delete rpcArgs.p_track_id;
    const retry = await admin.rpc('register_for_event', rpcArgs);
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    const status = error.message.includes('full') || error.message.includes('already') ? 409 : 400;
    invalidateCacheTags(CACHE_TAGS.ANALYTICS, CACHE_TAGS.NOTIFICATIONS);
  return NextResponse.json({ error: error.message }, { status });
  }

  if (data?.status === 'confirmed' && data?.ticket_id && ctx!.email) {
    const ticketId = data.ticket_id as string;
    const ticketCode = data.ticket_code as string;
    const qrToken = data.qr_token as string;
    const recipientEmail = ctx!.email;
    const userId = ctx!.id;
    const category = body.participant_category ?? 'student';

    // Dispatch ticket email after sending HTTP response so registration feels instant
    after(async () => {
      try {
        const [{ data: ev }, { data: prof }] = await Promise.all([
          admin.from('events').select('title, venue, starts_at').eq('id', eventId).single(),
          admin.from('profiles').select('full_name').eq('id', userId).single(),
        ]);

        await sendTicketEmail({
          ticketId,
          ticketCode,
          qrToken,
          recipientEmail,
          recipientName: prof?.full_name || recipientEmail,
          eventId,
          eventTitle: ev?.title ?? 'EDC AITR Event',
          eventVenue: ev?.venue ?? null,
          eventStartsAt: ev?.starts_at ?? null,
          category,
        });
      } catch (err) {
        console.error('[register] background ticket email failed:', err);
      }
    });
  }

  invalidateCacheTags(CACHE_TAGS.ANALYTICS, CACHE_TAGS.NOTIFICATIONS);
  return NextResponse.json({
    ok: true,
    ...data,
    email_sent: data?.status === 'confirmed' ? 'queued' : false,
  });
}
