import QRCode from 'qrcode';
import { createAdminClient } from '../auth/authorization';
import {
  DEFAULT_TICKET_TEMPLATE,
  normalizeEventEmailTemplates,
  renderSubjectText,
  renderTicketEmailHtml,
  type EventEmailTemplateConfig,
} from '../events/emailTemplates';

export interface TicketEmailPayload {
  ticketId: string;
  ticketCode: string;
  qrToken: string;
  recipientEmail: string;
  recipientName: string;
  eventId?: string;
  eventTitle: string;
  eventVenue: string | null;
  eventStartsAt: string | null;
  category: string;
  templateOverride?: EventEmailTemplateConfig;
}

export async function generateQrDataUrl(qrToken: string): Promise<string> {
  return QRCode.toDataURL(qrToken, {
    width: 320,
    margin: 2,
    color: {
      dark: '#111318',
      light: '#FAFAFC',
    },
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sends a PVR-style event ticket email with an attached/embedded QR code via Brevo.
 * Never throws on missing config — returns { sent: false, reason } cleanly.
 */
export async function sendTicketEmail(
  payload: TicketEmailPayload
): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'EDC Acropolis';

  if (!apiKey || !senderEmail || apiKey.includes('your-brevo')) {
    return { sent: false, reason: 'Brevo transactional email is not configured yet.' };
  }

  try {
    const pngBuffer = await QRCode.toBuffer(payload.qrToken, {
      type: 'png',
      width: 320,
      margin: 2,
      color: { dark: '#111318', light: '#FFFFFF' },
    });
    const base64Png = pngBuffer.toString('base64');

    const dateLabel = payload.eventStartsAt
      ? new Date(payload.eventStartsAt).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : 'Schedule TBA';

    const admin = createAdminClient();
    let ticketTemplate: EventEmailTemplateConfig = payload.templateOverride ?? DEFAULT_TICKET_TEMPLATE;
    if (!payload.templateOverride && payload.eventId) {
      const { data: evRow } = await admin
        .from('events')
        .select('email_templates')
        .eq('id', payload.eventId)
        .maybeSingle();
      if (evRow?.email_templates) {
        ticketTemplate = normalizeEventEmailTemplates(evRow.email_templates).ticket;
      }
    }

    const htmlContent = renderTicketEmailHtml({
      template: ticketTemplate,
      ticketCode: payload.ticketCode,
      qrSrc: `data:image/png;base64,${base64Png}`,
      recipientName: payload.recipientName,
      eventTitle: payload.eventTitle,
      eventVenue: payload.eventVenue,
      dateLabel,
      category: payload.category,
    });

    const subject = renderSubjectText(ticketTemplate.subject, {
      name: payload.recipientName,
      event: payload.eventTitle,
      venue: payload.eventVenue || 'Campus Auditorium',
      date: dateLabel,
      ticket_code: payload.ticketCode,
      category: payload.category.toUpperCase(),
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    let res: Response;
    try {
      res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: payload.recipientEmail, name: payload.recipientName }],
          subject: subject || `Your Ticket: ${payload.eventTitle} (${payload.ticketCode})`,
          htmlContent,
          attachment: [
            {
              name: 'ticket-qr.png',
              content: base64Png,
            },
          ],
        }),
      });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, reason: `Brevo API error (${res.status}): ${errText.slice(0, 120)}` };
    }

    await admin
      .from('tickets')
      .update({ email_sent_at: new Date().toISOString() })
      .eq('id', payload.ticketId);

    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : 'Email dispatch failed.' };
  }
}
