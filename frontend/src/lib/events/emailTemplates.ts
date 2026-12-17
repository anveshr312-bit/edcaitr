export interface EventEmailTemplateConfig {
  subject: string;
  badgeText: string;
  accentColor: string;
  bannerImageUrl?: string | null;
  introText: string;
  instructionsText: string;
  footerNote: string;
}

export interface EventEmailTemplatesBundle {
  ticket: EventEmailTemplateConfig;
  certificate: EventEmailTemplateConfig;
}

export const DEFAULT_ACCENT_COLOR = '#C01E30';
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export const DEFAULT_TICKET_TEMPLATE: EventEmailTemplateConfig = {
  subject: 'Your Ticket: {{event}} ({{ticket_code}})',
  badgeText: '★ OFFICIAL ADMISSION PASS ★',
  accentColor: '#C01E30',
  bannerImageUrl: null,
  introText: 'Hi {{name}}, your admission pass for {{event}} ({{category}}) is confirmed.',
  instructionsText:
    'Present this email or the attached ticket-qr.png at the gate.\nValid with college photo ID · Acropolis Group of Institutions, Indore',
  footerNote: 'Registration & Check-in (RD) Desk',
};

export const DEFAULT_CERTIFICATE_TEMPLATE: EventEmailTemplateConfig = {
  subject: 'Your Certificate: {{event}} ({{certificate_code}})',
  badgeText: 'Certificate Issued',
  accentColor: '#C01E30',
  bannerImageUrl: null,
  introText:
    'Hello {{name}}, your official certificate for {{event}} has been issued and linked to your EDC Acropolis account.',
  instructionsText: '',
  footerNote: 'Entrepreneurship Development Cell (EDC Acropolis) · Manglia Square, Indore',
};

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim());
}

export function isValidHttpsUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function clampString(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function normalizeSingleTemplate(
  raw: unknown,
  defaults: EventEmailTemplateConfig
): EventEmailTemplateConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    subject: clampString(obj.subject, defaults.subject, 160),
    badgeText: clampString(obj.badgeText, defaults.badgeText, 80),
    accentColor: isValidHexColor(obj.accentColor) ? obj.accentColor.trim() : defaults.accentColor,
    bannerImageUrl: isValidHttpsUrl(obj.bannerImageUrl) ? obj.bannerImageUrl.trim().slice(0, 500) : null,
    introText: clampString(obj.introText, defaults.introText, 800),
    instructionsText:
      typeof obj.instructionsText === 'string'
        ? obj.instructionsText.trim().slice(0, 800)
        : defaults.instructionsText,
    footerNote: clampString(obj.footerNote, defaults.footerNote, 240),
  };
}

export function normalizeEventEmailTemplates(raw: unknown): EventEmailTemplatesBundle {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    ticket: normalizeSingleTemplate(obj.ticket, DEFAULT_TICKET_TEMPLATE),
    certificate: normalizeSingleTemplate(obj.certificate, DEFAULT_CERTIFICATE_TEMPLATE),
  };
}

/**
 * Escapes HTML in both the template string and substituted variables,
 * then converts newlines to <br /> for safe email rendering.
 */
export function renderTemplateText(templateStr: string, vars: Record<string, string>): string {
  const escapedTemplate = escapeHtml(templateStr);
  const replaced = escapedTemplate.replace(/\{\{([a-z0-9_]+)\}\}/gi, (_, key: string) => {
    const val = vars[key.toLowerCase()];
    return val !== undefined ? escapeHtml(val) : '';
  });
  return replaced.replace(/\r?\n/g, '<br />');
}

/**
 * Plain-text substitution for email subject lines (no HTML escaping or <br />).
 */
export function renderSubjectText(templateStr: string, vars: Record<string, string>): string {
  return templateStr
    .replace(/\{\{([a-z0-9_]+)\}\}/gi, (_, key: string) => vars[key.toLowerCase()] ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export function renderTicketEmailHtml(params: {
  template: EventEmailTemplateConfig;
  ticketCode: string;
  qrSrc: string;
  recipientName: string;
  eventTitle: string;
  eventVenue: string | null;
  dateLabel: string;
  category: string;
}): string {
  const { template, ticketCode, qrSrc, recipientName, eventTitle, eventVenue, dateLabel, category } = params;
  const accent = isValidHexColor(template.accentColor) ? template.accentColor : DEFAULT_ACCENT_COLOR;
  const vars: Record<string, string> = {
    name: recipientName,
    event: eventTitle,
    venue: eventVenue || 'Campus Auditorium',
    date: dateLabel,
    ticket_code: ticketCode,
    category: category.toUpperCase(),
  };

  const bannerHtml =
    template.bannerImageUrl && isValidHttpsUrl(template.bannerImageUrl)
      ? `<div style="background:#111318;"><img src="${escapeHtml(template.bannerImageUrl)}" alt="${escapeHtml(eventTitle)}" style="display:block;width:100%;max-height:180px;object-fit:cover;" /></div>`
      : '';

  const introHtml = template.introText
    ? `<p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#334155;">${renderTemplateText(template.introText, vars)}</p>`
    : '';

  const instructionsHtml = template.instructionsText
    ? `<p style="margin:16px 0 0;font-size:11px;color:#686D7A;text-align:center;line-height:1.45;">${renderTemplateText(template.instructionsText, vars)}</p>`
    : '';

  return `
    <div style="background:#FAFAFC;padding:32px 16px;font-family:system-ui,-apple-system,sans-serif;color:#111318;">
      <div style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD4;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(17,19,24,0.06);">
        ${bannerHtml}
        <div style="background:#111318;color:#FAFAFC;padding:24px 20px;text-align:center;">
          <div style="font-size:11px;letter-spacing:0.12em;color:${accent};font-weight:700;text-transform:uppercase;">
            ENTREPRENEURSHIP DEVELOPMENT CELL (EDC)
          </div>
          <div style="font-size:10px;color:#A0A6B2;letter-spacing:0.06em;margin-top:2px;text-transform:uppercase;">
            Acropolis Group of Institutions, Indore
          </div>
          <div style="display:inline-block;background:${accent};color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.14em;padding:4px 12px;border-radius:4px;margin-top:12px;text-transform:uppercase;">
            ${escapeHtml(template.badgeText)}
          </div>
          <h1 style="margin:12px 0 4px;font-size:20px;line-height:1.25;font-weight:700;color:#FAFAFC;">
            ${escapeHtml(eventTitle)}
          </h1>
          <div style="font-size:11px;color:#A0A6B2;font-family:monospace;">
            REF: PVR-EDC-${escapeHtml(ticketCode.slice(-8))}
          </div>
        </div>

        <div style="padding:20px 24px;">
          ${introHtml}
          <table style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.4;">
            <tr>
              <td style="padding:6px 0;color:#686D7A;text-transform:uppercase;font-size:11px;font-weight:600;">Audi / Venue</td>
              <td style="padding:6px 0;text-align:right;font-weight:600;color:#111318;">${escapeHtml(eventVenue || 'Campus Auditorium')}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#686D7A;text-transform:uppercase;font-size:11px;font-weight:600;">When</td>
              <td style="padding:6px 0;text-align:right;font-weight:600;color:#111318;">${escapeHtml(dateLabel)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#686D7A;text-transform:uppercase;font-size:11px;font-weight:600;">Attendee</td>
              <td style="padding:6px 0;text-align:right;font-weight:600;color:#111318;">${escapeHtml(recipientName)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#686D7A;text-transform:uppercase;font-size:11px;font-weight:600;">Category</td>
              <td style="padding:6px 0;text-align:right;font-weight:600;color:${accent};">${escapeHtml(category.toUpperCase())}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#686D7A;text-transform:uppercase;font-size:11px;font-weight:600;">Admit</td>
              <td style="padding:6px 0;text-align:right;font-weight:600;color:#111318;">01 Person</td>
            </tr>
          </table>

          <div style="margin:16px 0;border-top:1.5px dashed #CBD5E1;text-align:center;">
            <span style="background:#FFFFFF;position:relative;top:-9px;padding:0 8px;font-size:10px;color:#A0A6B2;letter-spacing:0.08em;text-transform:uppercase;">
              ✂ Entry Stub ✂
            </span>
          </div>

          <div style="text-align:center;padding:12px;background:#FAFAFC;border:1px solid #E2DDD4;border-radius:8px;">
            <div style="font-size:11px;font-weight:700;color:#111318;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">
              Scan for Admission
            </div>
            <img src="${qrSrc}" alt="Ticket QR Code" width="160" height="160" style="display:block;margin:0 auto;border-radius:4px;" />
            <div style="font-size:12px;font-family:monospace;font-weight:700;color:#111318;margin-top:8px;">
              ${escapeHtml(ticketCode)}
            </div>
            <div style="font-size:10px;color:#686D7A;margin-top:4px;">
              ${escapeHtml(template.footerNote)}
            </div>
          </div>

          ${instructionsHtml}
        </div>
      </div>
    </div>
  `;
}

export function renderCertificateEmailHtml(params: {
  template: EventEmailTemplateConfig;
  recipientName: string;
  eventTitle: string;
  categoryLabel: string;
  certificateCode: string;
  ctaUrl: string;
}): string {
  const { template, recipientName, eventTitle, categoryLabel, certificateCode, ctaUrl } = params;
  const accent = isValidHexColor(template.accentColor) ? template.accentColor : DEFAULT_ACCENT_COLOR;
  const vars: Record<string, string> = {
    name: recipientName || 'Participant',
    event: eventTitle || 'EDC Acropolis Event',
    category: categoryLabel || 'Participant',
    certificate_code: certificateCode || '',
    ticket_code: certificateCode || '',
  };

  const bannerHtml =
    template.bannerImageUrl && isValidHttpsUrl(template.bannerImageUrl)
      ? `<tr><td><img src="${escapeHtml(template.bannerImageUrl)}" alt="${escapeHtml(eventTitle)}" style="display:block;width:100%;max-height:180px;object-fit:cover;" /></td></tr>`
      : '';

  const instructionsHtml = template.instructionsText
    ? `<p style="margin:0 0 18px;font-size:13px;line-height:1.55;color:#52525B;">${renderTemplateText(template.instructionsText, vars)}</p>`
    : '';

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Your Certificate — ${escapeHtml(eventTitle)}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#F4F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#121316;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F4F6;padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E5EB;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
              ${bannerHtml}
              <tr>
                <td style="background-color:#121316;padding:28px 24px;text-align:center;">
                  <div style="font-size:22px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
                    EDC <span style="color:${accent};">Acropolis</span>
                  </div>
                  <div style="font-size:11px;color:#A4A4A8;margin-top:4px;letter-spacing:0.06em;text-transform:uppercase;">
                    Entrepreneurship Development Cell · Acropolis Group of Institutions
                  </div>
                  <div style="margin-top:14px;">
                    <span style="display:inline-block;padding:4px 14px;border-radius:999px;background-color:${accent};color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      ${escapeHtml(template.badgeText)}
                    </span>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 24px;">
                  <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#27272A;">
                    ${renderTemplateText(template.introText, vars)}
                  </p>
                  ${instructionsHtml}

                  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAFAFC;border:1px solid #EBEBF0;border-radius:10px;margin-bottom:24px;">
                    <tr>
                      <td style="padding:14px 18px;border-bottom:1px solid #EBEBF0;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Recipient Name</span>
                        <div style="font-weight:700;color:#121316;margin-top:2px;">${escapeHtml(recipientName || 'Participant')}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:14px 18px;border-bottom:1px solid #EBEBF0;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Recognition / Category</span>
                        <div style="font-weight:700;color:${accent};margin-top:2px;">${escapeHtml(categoryLabel || 'Participant')}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:14px 18px;font-size:13px;">
                        <span style="color:#71717A;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:0.05em;">Certificate Code</span>
                        <div style="font-family:monospace;font-weight:700;color:#121316;margin-top:2px;">${escapeHtml(certificateCode)}</div>
                      </td>
                    </tr>
                  </table>

                  <div style="text-align:center;margin-top:8px;">
                    <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 28px;background-color:${accent};color:#FFFFFF;text-decoration:none;border-radius:999px;font-size:13px;font-weight:700;letter-spacing:0.02em;">
                      Preview &amp; Download Certificate →
                    </a>
                  </div>
                </td>
              </tr>
              <tr>
                <td style="background-color:#FAFAFC;border-top:1px solid #EBEBF0;padding:18px 24px;text-align:center;font-size:11px;color:#71717A;">
                  ${escapeHtml(template.footerNote)}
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
