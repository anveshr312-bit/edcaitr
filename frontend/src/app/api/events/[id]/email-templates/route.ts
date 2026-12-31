import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { createAdminClient, getUserContext, requireRole } from '../../../../../lib/auth/authorization';
import {
  DEFAULT_CERTIFICATE_TEMPLATE,
  DEFAULT_TICKET_TEMPLATE,
  getSiteUrl,
  isValidHexColor,
  isValidHttpsUrl,
  normalizeEventEmailTemplates,
  renderCertificateEmailHtml,
  renderSubjectText,
  renderTicketEmailHtml,
  type EventEmailTemplateConfig,
} from '../../../../../lib/events/emailTemplates';
import { formatEventDateTimeIST } from '../../../../../lib/events/datetime';

async function checkCanEditTemplates(
  admin: ReturnType<typeof createAdminClient>,
  eventId: string,
  userId: string
): Promise<boolean> {
  const { data: rpcAllowed, error: rpcErr } = await admin.rpc('can_edit_event_email_templates', {
    p_event_id: eventId,
    p_user_id: userId,
  });
  if (!rpcErr) return Boolean(rpcAllowed);

  const [{ data: canManage }, { data: designMember }] = await Promise.all([
    admin.rpc('can_manage_event', { p_event_id: eventId, p_user_id: userId }),
    admin
      .from('event_team_members')
      .select('id')
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .eq('team_code', 'DESIGN')
      .maybeSingle(),
  ]);
  return Boolean(canManage || designMember);
}

function validateTemplatePatch(
  raw: unknown,
  label: string
): string | null {
  if (!raw || typeof raw !== 'object') return `${label} template must be an object.`;
  const obj = raw as Record<string, unknown>;
  if (obj.accentColor !== undefined && obj.accentColor !== '' && !isValidHexColor(obj.accentColor)) {
    return `${label}: accentColor must be a valid 6-digit hex color (e.g. #C01E30).`;
  }
  if (
    obj.bannerImageUrl !== undefined &&
    obj.bannerImageUrl !== null &&
    obj.bannerImageUrl !== '' &&
    !isValidHttpsUrl(obj.bannerImageUrl)
  ) {
    return `${label}: bannerImageUrl must be a valid https:// URL.`;
  }
  if (typeof obj.subject === 'string' && obj.subject.length > 160) {
    return `${label}: subject must be 160 characters or fewer.`;
  }
  if (typeof obj.badgeText === 'string' && obj.badgeText.length > 80) {
    return `${label}: badgeText must be 80 characters or fewer.`;
  }
  if (typeof obj.introText === 'string' && obj.introText.length > 800) {
    return `${label}: introText must be 800 characters or fewer.`;
  }
  if (typeof obj.instructionsText === 'string' && obj.instructionsText.length > 800) {
    return `${label}: instructionsText must be 800 characters or fewer.`;
  }
  if (typeof obj.footerNote === 'string' && obj.footerNote.length > 240) {
    return `${label}: footerNote must be 240 characters or fewer.`;
  }
  return null;
}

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
  const allowed = await checkCanEditTemplates(admin, eventId, ctx!.id);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Only Event SPOCs, Advisors, Directors, or assigned DESIGN squad members can access email templates.' },
      { status: 403 }
    );
  }

  const { data: event, error } = await admin
    .from('events')
    .select('id, title, slug, venue, starts_at, email_templates')
    .eq('id', eventId)
    .maybeSingle();

  if (error || !event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  return NextResponse.json({
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      venue: event.venue,
      starts_at: event.starts_at,
    },
    email_templates: normalizeEventEmailTemplates(event.email_templates),
  });
}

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

  const { id: eventId } = await context.params;
  const admin = createAdminClient();
  const allowed = await checkCanEditTemplates(admin, eventId, ctx!.id);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Only Event SPOCs, Advisors, Directors, or assigned DESIGN squad members can edit email templates.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const ticketErr = body.ticket !== undefined ? validateTemplatePatch(body.ticket, 'Ticket') : null;
  if (ticketErr) return NextResponse.json({ error: ticketErr }, { status: 400 });

  const certErr =
    body.certificate !== undefined ? validateTemplatePatch(body.certificate, 'Certificate') : null;
  if (certErr) return NextResponse.json({ error: certErr }, { status: 400 });

  const { data: existing } = await admin
    .from('events')
    .select('email_templates')
    .eq('id', eventId)
    .maybeSingle();

  const current = normalizeEventEmailTemplates(existing?.email_templates);
  const nextTemplates = normalizeEventEmailTemplates({
    ticket: body.ticket ?? current.ticket,
    certificate: body.certificate ?? current.certificate,
  });

  const { error: updateErr } = await admin
    .from('events')
    .update({ email_templates: nextTemplates })
    .eq('id', eventId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, email_templates: nextTemplates });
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
  const admin = createAdminClient();
  const allowed = await checkCanEditTemplates(admin, eventId, ctx!.id);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Only Event SPOCs, Advisors, Directors, or assigned DESIGN squad members can send test emails.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || body.action !== 'send_test') {
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  }

  const kind: 'ticket' | 'certificate' = body.kind === 'certificate' ? 'certificate' : 'ticket';
  const recipientEmail = ctx!.email?.trim();
  if (!recipientEmail) {
    return NextResponse.json({ error: 'Your account has no email address.' }, { status: 400 });
  }

  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'EDC Acropolis';
  if (!apiKey || !senderEmail || apiKey.includes('your-brevo')) {
    return NextResponse.json(
      { error: 'Brevo transactional email is not configured on this environment.' },
      { status: 503 }
    );
  }

  const { data: event } = await admin
    .from('events')
    .select('id, title, venue, starts_at, email_templates')
    .eq('id', eventId)
    .maybeSingle();
  if (!event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  const saved = normalizeEventEmailTemplates(event.email_templates);
  const template: EventEmailTemplateConfig = body.template
    ? normalizeEventEmailTemplates({ [kind]: body.template })[kind]
    : kind === 'ticket'
      ? saved.ticket ?? DEFAULT_TICKET_TEMPLATE
      : saved.certificate ?? DEFAULT_CERTIFICATE_TEMPLATE;

  const dateLabel = formatEventDateTimeIST(event.starts_at);

  const sampleVars = {
    name: 'Sample Participant',
    event: event.title,
    venue: event.venue || 'Campus Auditorium',
    date: dateLabel,
    ticket_code: 'EC-TEST1234',
    certificate_code: 'EC-CERT-TEST1234',
    category: 'STUDENT',
  };

  let htmlContent: string;
  let subject: string;
  let attachment: Array<{ name: string; content: string }> | undefined;

  if (kind === 'ticket') {
    const pngBuffer = await QRCode.toBuffer('SAMPLE-QR-EC-TEST1234', {
      type: 'png',
      width: 320,
      margin: 2,
      color: { dark: '#111318', light: '#FFFFFF' },
    });
    const base64Png = pngBuffer.toString('base64');
    const qrSrc = `${getSiteUrl()}/api/tickets/qr?token=${encodeURIComponent('SAMPLE-QR-EC-TEST1234')}`;
    htmlContent = renderTicketEmailHtml({
      template,
      ticketCode: sampleVars.ticket_code,
      qrSrc,
      recipientName: sampleVars.name,
      eventTitle: sampleVars.event,
      eventVenue: event.venue,
      dateLabel,
      category: 'student',
    });
    subject = `[TEST] ${renderSubjectText(template.subject, sampleVars)}`;
    attachment = [{ name: 'ticket-qr.png', content: base64Png }];
  } else {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://edcaitr.vercel.app').replace(/\/+$/, '');
    htmlContent = renderCertificateEmailHtml({
      template,
      recipientName: sampleVars.name,
      eventTitle: sampleVars.event,
      categoryLabel: 'Participant',
      certificateCode: sampleVars.certificate_code,
      ctaUrl: `${siteUrl}/events?tab=certificates`,
    });
    subject = `[TEST] ${renderSubjectText(template.subject, sampleVars)}`;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: recipientEmail, name: recipientEmail }],
      subject,
      htmlContent,
      ...(attachment ? { attachment } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return NextResponse.json(
      { error: `Brevo API error (${res.status}): ${errText.slice(0, 140)}` },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, sentTo: recipientEmail });
}
