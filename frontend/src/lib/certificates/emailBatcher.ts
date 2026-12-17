import { createAdminClient } from '../auth/authorization';
import {
  DEFAULT_CERTIFICATE_TEMPLATE,
  normalizeEventEmailTemplates,
  renderCertificateEmailHtml,
  renderSubjectText,
  type EventEmailTemplateConfig,
} from '../events/emailTemplates';

const DAILY_BREVO_QUOTA = 295;
const DEFAULT_BATCH_LIMIT = 60;
const CONCURRENCY = 5;

export interface CertificateBatchResult {
  processed: number;
  sent: number;
  failed: number;
  sentLast24h: number;
  availableQuota: number;
  skippedReason?: string;
}

interface QueueRow {
  id: string;
  certificate_id: string;
  event_id: string;
  user_id: string;
  recipient_email: string;
  recipient_name: string;
  event_title: string;
  category_label: string;
  certificate_code: string;
  attempts: number;
}

async function dispatchSingleCertificateEmail(
  row: QueueRow,
  apiKey: string,
  senderEmail: string,
  senderName: string,
  ctaUrl: string,
  template: EventEmailTemplateConfig
): Promise<{ ok: boolean; error?: string }> {
  const email = row.recipient_email?.trim();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Missing or invalid recipient email address.' };
  }

  const subject = renderSubjectText(template.subject, {
    name: row.recipient_name || 'Participant',
    event: row.event_title || 'EDC Acropolis',
    category: row.category_label || 'Participant',
    certificate_code: row.certificate_code,
    ticket_code: row.certificate_code,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email, name: row.recipient_name || 'Participant' }],
        subject: subject || `Your Certificate: ${row.event_title || 'EDC Acropolis'} (${row.certificate_code})`,
        htmlContent: renderCertificateEmailHtml({
          template,
          recipientName: row.recipient_name,
          eventTitle: row.event_title,
          categoryLabel: row.category_label,
          certificateCode: row.certificate_code,
          ctaUrl,
        }),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `Brevo API error (${res.status}): ${errText.slice(0, 180)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Brevo dispatch failed.' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Processes pending certificate emails within Brevo's rolling 24h quota (295/day).
 * Fails gracefully when BREVO_API_KEY is not configured in development.
 */
export async function processCertificateEmailBatch(options?: {
  eventId?: string;
  maxBatch?: number;
}): Promise<CertificateBatchResult> {
  const admin = createAdminClient();
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { count: sentCountRaw } = await admin
    .from('certificate_email_queue')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('sent_at', sinceIso);

  const sentLast24h = sentCountRaw ?? 0;
  const availableQuota = Math.max(0, DAILY_BREVO_QUOTA - sentLast24h);

  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'edc@acropolis.in';
  const senderName = process.env.BREVO_SENDER_NAME || 'EDC Acropolis';

  if (!apiKey || apiKey.includes('your-brevo')) {
    return {
      processed: 0,
      sent: 0,
      failed: 0,
      sentLast24h,
      availableQuota,
      skippedReason: 'Brevo transactional email is not configured yet.',
    };
  }

  if (availableQuota <= 0) {
    return {
      processed: 0,
      sent: 0,
      failed: 0,
      sentLast24h,
      availableQuota: 0,
      skippedReason: 'Rolling 24h Brevo email quota reached (295/day).',
    };
  }

  const batchLimit = Math.min(availableQuota, options?.maxBatch ?? DEFAULT_BATCH_LIMIT);
  let query = admin
    .from('certificate_email_queue')
    .select(
      'id, certificate_id, event_id, user_id, recipient_email, recipient_name, event_title, category_label, certificate_code, attempts'
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(batchLimit);

  if (options?.eventId) {
    query = query.eq('event_id', options.eventId);
  }

  const { data: pendingRows, error: fetchError } = await query;
  if (fetchError || !pendingRows || pendingRows.length === 0) {
    return {
      processed: 0,
      sent: 0,
      failed: 0,
      sentLast24h,
      availableQuota,
      skippedReason: fetchError ? fetchError.message : undefined,
    };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://edcaitr.vercel.app').replace(/\/+$/, '');
  const ctaUrl = `${siteUrl}/events?tab=certificates`;

  const eventIds = Array.from(new Set((pendingRows as QueueRow[]).map((r) => r.event_id).filter(Boolean)));
  const templateByEventId = new Map<string, EventEmailTemplateConfig>();
  if (eventIds.length > 0) {
    const { data: evTemplates } = await admin
      .from('events')
      .select('id, email_templates')
      .in('id', eventIds);
    for (const ev of evTemplates ?? []) {
      templateByEventId.set(
        String(ev.id),
        normalizeEventEmailTemplates(ev.email_templates).certificate
      );
    }
  }

  let sent = 0;
  let failed = 0;

  for (let i = 0; i < pendingRows.length; i += CONCURRENCY) {
    const chunk = pendingRows.slice(i, i + CONCURRENCY) as QueueRow[];
    const outcomes = await Promise.all(
      chunk.map(async (row) => {
        const result = await dispatchSingleCertificateEmail(
          row,
          apiKey,
          senderEmail,
          senderName,
          ctaUrl,
          templateByEventId.get(row.event_id) ?? DEFAULT_CERTIFICATE_TEMPLATE
        );
        return { row, result };
      })
    );

    await Promise.all(
      outcomes.map(async ({ row, result }) => {
        if (result.ok) {
          sent += 1;
          await admin
            .from('certificate_email_queue')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              attempts: (row.attempts ?? 0) + 1,
              last_error: null,
            })
            .eq('id', row.id);
        } else {
          failed += 1;
          await admin
            .from('certificate_email_queue')
            .update({
              status: 'failed',
              attempts: (row.attempts ?? 0) + 1,
              last_error: (result.error || 'Email delivery failed.').slice(0, 300),
            })
            .eq('id', row.id);
        }
      })
    );
  }

  return {
    processed: pendingRows.length,
    sent,
    failed,
    sentLast24h: sentLast24h + sent,
    availableQuota: Math.max(0, availableQuota - sent),
  };
}
