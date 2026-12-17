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

export const LOCKED_EMAIL_SIGNOFF_LINES = [
  'Best regards,',
  'Anvesh Rathore',
  'Core Team,',
  'Entrepreneurship Development Cell',
] as const;

export const DEFAULT_TICKET_TEMPLATE: EventEmailTemplateConfig = {
  subject: 'Your Registration Confirmation: {{event}} ({{ticket_code}})',
  badgeText: 'Your Registration Confirmation',
  accentColor: '#C01E30',
  bannerImageUrl: null,
  introText:
    'Dear {{name}},\n\nWe confirm your registration for {{event}}.\n\nYour registration details are as follows:',
  instructionsText:
    'Looking forward to seeing you at the event. Please present this QR code at the admission desk with your college photo ID.',
  footerNote: '© Entrepreneurship Development Cell, AITR · Indore',
};

export const DEFAULT_CERTIFICATE_TEMPLATE: EventEmailTemplateConfig = {
  subject: 'Your Certificate: {{event}} ({{certificate_code}})',
  badgeText: 'Your Official Certificate',
  accentColor: '#C01E30',
  bannerImageUrl: null,
  introText:
    'Dear {{name}},\n\nYour official certificate for {{event}} has been issued and linked to your EDC Acropolis account.',
  instructionsText: 'You can preview and download your verified certificate using the button below.',
  footerNote: '© Entrepreneurship Development Cell, AITR · Indore',
};

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://edcaitr.vercel.app').replace(/\/+$/, '');
}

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

function renderLockedSignoffHtml(logoUrl: string): string {
  return `
    <div style="margin-top:24px;font-size:14px;line-height:1.6;color:#111827;">
      <div>Best regards,</div>
      <div style="font-weight:600;margin-top:2px;">Anvesh Rathore</div>
      <div>Core Team,</div>
      <div>Entrepreneurship Development Cell</div>
      <img src="${escapeHtml(logoUrl)}" alt="Entrepreneurship Development Cell" style="height:28px;width:auto;display:block;margin-top:10px;" />
    </div>
  `;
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
  siteUrl?: string;
  includeSignoff?: boolean;
}): string {
  const { template, ticketCode, qrSrc, recipientName, eventTitle, eventVenue, dateLabel, category } = params;
  const includeSignoff = params.includeSignoff ?? true;
  const accent = isValidHexColor(template.accentColor) ? template.accentColor : DEFAULT_ACCENT_COLOR;
  const logoUrl = `${(params.siteUrl || getSiteUrl()).replace(/\/+$/, '')}/edc-logo-light.png`;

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
      ? `<div style="margin-bottom:20px;border-radius:6px;overflow:hidden;"><img src="${escapeHtml(template.bannerImageUrl)}" alt="${escapeHtml(eventTitle)}" style="display:block;width:100%;max-height:180px;object-fit:cover;" /></div>`
      : '';

  const introHtml = template.introText
    ? `<div style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#1F2937;">${renderTemplateText(template.introText, vars)}</div>`
    : '';

  const instructionsHtml = template.instructionsText
    ? `<p style="margin:22px 0 0;font-size:14px;line-height:1.6;color:#1F2937;">${renderTemplateText(template.instructionsText, vars)}</p>`
    : '';

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${escapeHtml(template.badgeText)} — ${escapeHtml(eventTitle)}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F9;padding:32px 16px;">
        <tr>
          <td align="center">
            <!-- Top Brand Logo -->
            <div style="margin-bottom:20px;text-align:center;">
              <img src="${escapeHtml(logoUrl)}" alt="EDC Acropolis" style="height:40px;width:auto;display:block;margin:0 auto;" />
            </div>

            <!-- Main White Card -->
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:6px;text-align:left;">
              <tr>
                <td style="padding:36px 36px 32px;">
                  ${bannerHtml}
                  <h1 style="margin:0 0 24px;text-align:center;font-size:20px;line-height:1.3;font-weight:700;color:#111827;">
                    ${escapeHtml(template.badgeText)}
                  </h1>

                  ${introHtml}

                  <div style="margin:0 0 24px;font-size:14px;line-height:1.75;color:#111827;">
                    <div><strong>Name:</strong> ${escapeHtml(recipientName)}</div>
                    <div><strong>Booking ID:</strong> <span style="font-family:monospace;">${escapeHtml(ticketCode)}</span></div>
                    <div><strong>Ticket Category:</strong> <span style="color:${accent};font-weight:600;">${escapeHtml(category.toUpperCase())}</span></div>
                    <div><strong>Organiser:</strong> Entrepreneurship Development Cell, AITR</div>
                    <div><strong>Event Date:</strong> ${escapeHtml(dateLabel)}</div>
                    <div><strong>Event Venue:</strong> ${escapeHtml(eventVenue || 'Campus Auditorium')}</div>
                  </div>

                  <!-- Centered QR Pass -->
                  <div style="text-align:center;margin:24px 0;">
                    <img src="${qrSrc}" alt="Ticket QR Code" width="180" height="180" style="display:block;margin:0 auto;" />
                  </div>

                  ${instructionsHtml}
                  ${includeSignoff ? renderLockedSignoffHtml(logoUrl) : ''}
                </td>
              </tr>
            </table>

            <!-- Outer Footer -->
            <div style="max-width:560px;margin:18px auto 0;text-align:center;font-size:11px;color:#6B7280;line-height:1.5;">
              ${escapeHtml(template.footerNote)}
            </div>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

export function renderCertificateEmailHtml(params: {
  template: EventEmailTemplateConfig;
  recipientName: string;
  eventTitle: string;
  categoryLabel: string;
  certificateCode: string;
  ctaUrl: string;
  siteUrl?: string;
  includeSignoff?: boolean;
}): string {
  const { template, recipientName, eventTitle, categoryLabel, certificateCode, ctaUrl } = params;
  const includeSignoff = params.includeSignoff ?? true;
  const accent = isValidHexColor(template.accentColor) ? template.accentColor : DEFAULT_ACCENT_COLOR;
  const logoUrl = `${(params.siteUrl || getSiteUrl()).replace(/\/+$/, '')}/edc-logo-light.png`;

  const vars: Record<string, string> = {
    name: recipientName || 'Participant',
    event: eventTitle || 'EDC Acropolis Event',
    category: categoryLabel || 'Participant',
    certificate_code: certificateCode || '',
    ticket_code: certificateCode || '',
  };

  const bannerHtml =
    template.bannerImageUrl && isValidHttpsUrl(template.bannerImageUrl)
      ? `<div style="margin-bottom:20px;border-radius:6px;overflow:hidden;"><img src="${escapeHtml(template.bannerImageUrl)}" alt="${escapeHtml(eventTitle)}" style="display:block;width:100%;max-height:180px;object-fit:cover;" /></div>`
      : '';

  const instructionsHtml = template.instructionsText
    ? `<p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#1F2937;">${renderTemplateText(template.instructionsText, vars)}</p>`
    : '';

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${escapeHtml(template.badgeText)} — ${escapeHtml(eventTitle)}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F9;padding:32px 16px;">
        <tr>
          <td align="center">
            <div style="margin-bottom:20px;text-align:center;">
              <img src="${escapeHtml(logoUrl)}" alt="EDC Acropolis" style="height:40px;width:auto;display:block;margin:0 auto;" />
            </div>

            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:6px;text-align:left;">
              <tr>
                <td style="padding:36px 36px 32px;">
                  ${bannerHtml}
                  <h1 style="margin:0 0 24px;text-align:center;font-size:20px;line-height:1.3;font-weight:700;color:#111827;">
                    ${escapeHtml(template.badgeText)}
                  </h1>

                  <div style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#1F2937;">
                    ${renderTemplateText(template.introText, vars)}
                  </div>

                  <div style="margin:0 0 24px;font-size:14px;line-height:1.75;color:#111827;">
                    <div><strong>Recipient Name:</strong> ${escapeHtml(recipientName || 'Participant')}</div>
                    <div><strong>Event:</strong> ${escapeHtml(eventTitle || 'EDC Acropolis Event')}</div>
                    <div><strong>Recognition / Category:</strong> <span style="color:${accent};font-weight:600;">${escapeHtml(categoryLabel || 'Participant')}</span></div>
                    <div><strong>Certificate Code:</strong> <span style="font-family:monospace;">${escapeHtml(certificateCode)}</span></div>
                  </div>

                  <div style="text-align:center;margin:24px 0;">
                    <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 26px;background-color:${accent};color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">
                      Preview &amp; Download Certificate →
                    </a>
                  </div>

                  ${instructionsHtml}
                  ${includeSignoff ? renderLockedSignoffHtml(logoUrl) : ''}
                </td>
              </tr>
            </table>

            <div style="max-width:560px;margin:18px auto 0;text-align:center;font-size:11px;color:#6B7280;line-height:1.5;">
              ${escapeHtml(template.footerNote)}
            </div>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}
