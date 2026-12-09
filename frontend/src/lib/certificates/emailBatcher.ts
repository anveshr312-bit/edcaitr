import { createAdminClient } from '../auth/authorization';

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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCertificateEmailHtml(row: QueueRow, ctaUrl: string): string {
  const recipient = escapeHtml(row.recipient_name || 'Participant');
  const eventTitle = escapeHtml(row.event_title || 'EDC Acropolis Event');
  const category = escapeHtml(row.category_label || 'Participant');
  const code = escapeHtml(row.certificate_code || '');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Your Certificate — ${eventTitle}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#F4F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#121316;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F4F6;padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E5EB;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
              <tr>
                <td style="background-color:#121316;padding:28px 24px;text-align:center;">
                  <div style="font-size:22px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
                    EDC <span style="color:#C01E30;">Acropolis</span>
                  </div>
                  <div style="font-size:11px;color:#A4A4A8;margin-top:4px;letter-spacing:0.06em;text-transform:uppercase;">
                    Entrepreneurship Development Cell · Acropolis Group of Institutions
                  </div>
                  <div style="margin-top:14px;">
                    <span style="display:inline-block;padding:4px 14px;border-radius:999px;background-color:rgba(192,30,48,0.2);border:1px solid rgba(192,30,48,0.45);color:#FCA5A5;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      Certificate Issued
                    </span>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 24px;">
                  <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:#121316;">
                    Hello ${recipient},
                  </p>
                  <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#4A4B50;">
                    Your official certificate for <strong>${eventTitle}</strong> has been issued and linked to your EDC Acropolis account.
                  </p>

                  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAFAFC;border:1px solid #EBEBF0;border-radius:10px;margin-bottom:24px;">
                    <tr>
                      <td style="padding:14px 18px;border-bottom:1px solid #EBEBF0;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Recipient Name</span>
                        <div style="font-weight:700;color:#121316;margin-top:2px;">${recipient}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:14px 18px;border-bottom:1px solid #EBEBF0;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Recognition / Category</span>
                        <div style="font-weight:700;color:#C01E30;margin-top:2px;">${category}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:14px 18px;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Certificate Code</span>
                        <div style="font-family:monospace;font-weight:700;color:#121316;margin-top:2px;">${code}</div>
                      </td>
                    </tr>
                  </table>

                  <div style="text-align:center;margin-top:8px;">
                    <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 28px;background-color:#C01E30;color:#FFFFFF;text-decoration:none;border-radius:999px;font-size:13px;font-weight:700;letter-spacing:0.02em;">
                      Preview &amp; Download Certificate →
                    </a>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="background-color:#FAFAFC;border-top:1px solid #EBEBF0;padding:18px 24px;text-align:center;font-size:11px;color:#71717A;">
                  Entrepreneurship Development Cell (EDC Acropolis) · Manglia Square, Indore
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

async function dispatchSingleCertificateEmail(
  row: QueueRow,
  apiKey: string,
  senderEmail: string,
  senderName: string,
  ctaUrl: string
): Promise<{ ok: boolean; error?: string }> {
  const email = row.recipient_email?.trim();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Missing or invalid recipient email address.' };
  }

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
        subject: `Your Certificate: ${row.event_title || 'EDC Acropolis'} (${row.certificate_code})`,
        htmlContent: buildCertificateEmailHtml(row, ctaUrl),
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
          ctaUrl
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
