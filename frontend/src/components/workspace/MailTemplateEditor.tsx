'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Mail,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import ImageUploadField from '../ImageUploadField';
import {
  DEFAULT_CERTIFICATE_TEMPLATE,
  DEFAULT_TICKET_TEMPLATE,
  normalizeEventEmailTemplates,
  renderCertificateEmailHtml,
  renderTicketEmailHtml,
  type EventEmailTemplateConfig,
  type EventEmailTemplatesBundle,
} from '../../lib/events/emailTemplates';

const ACCENT_PRESETS = ['#C01E30', '#111318', '#0F766E'];
const PLACEHOLDERS = [
  '{{name}}',
  '{{event}}',
  '{{venue}}',
  '{{date}}',
  '{{ticket_code}}',
  '{{category}}',
];

const SAMPLE_QR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#ffffff"/><rect x="14" y="14" width="38" height="38" fill="none" stroke="#111318" stroke-width="6"/><rect x="26" y="26" width="14" height="14" fill="#111318"/><rect x="108" y="14" width="38" height="38" fill="none" stroke="#111318" stroke-width="6"/><rect x="120" y="26" width="14" height="14" fill="#111318"/><rect x="14" y="108" width="38" height="38" fill="none" stroke="#111318" stroke-width="6"/><rect x="26" y="120" width="14" height="14" fill="#111318"/><rect x="68" y="22" width="10" height="10" fill="#111318"/><rect x="82" y="34" width="12" height="12" fill="#111318"/><rect x="68" y="68" width="24" height="24" fill="#C01E30"/><rect x="104" y="72" width="14" height="14" fill="#111318"/><rect x="70" y="110" width="16" height="16" fill="#111318"/><rect x="106" y="108" width="32" height="12" fill="#111318"/><rect x="120" y="128" width="18" height="18" fill="#111318"/></svg>'
  );

export default function MailTemplateEditor({
  event,
  initialTemplates,
}: {
  event: {
    id: string;
    title: string;
    venue: string | null;
    starts_at?: string | null;
  };
  initialTemplates?: unknown;
}) {
  const [bundle, setBundle] = useState<EventEmailTemplatesBundle>(() =>
    normalizeEventEmailTemplates(initialTemplates)
  );
  const [kind, setKind] = useState<'ticket' | 'certificate'>('ticket');
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/events/${event.id}/email-templates`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.email_templates) {
          setBundle(normalizeEventEmailTemplates(data.email_templates));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [event.id]);

  const activeTemplate = bundle[kind];

  function updateField<K extends keyof EventEmailTemplateConfig>(
    key: K,
    value: EventEmailTemplateConfig[K]
  ) {
    setBundle((prev) => ({
      ...prev,
      [kind]: {
        ...prev[kind],
        [key]: value,
      },
    }));
    if (status) setStatus(null);
  }

  function insertPlaceholder(token: string) {
    updateField(
      'introText',
      activeTemplate.introText ? `${activeTemplate.introText} ${token}` : token
    );
  }

  function handleReset() {
    const def = kind === 'ticket' ? DEFAULT_TICKET_TEMPLATE : DEFAULT_CERTIFICATE_TEMPLATE;
    setBundle((prev) => ({ ...prev, [kind]: { ...def } }));
    setStatus({ text: `Reset ${kind} template to default. Click Save Template to apply.` });
  }

  async function handleSave() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/events/${event.id}/email-templates`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bundle),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to save templates.');
      if (data.email_templates) {
        setBundle(normalizeEventEmailTemplates(data.email_templates));
      }
      setStatus({ text: 'Email templates saved for this event.' });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Save failed.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTest() {
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/events/${event.id}/email-templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_test',
          kind,
          template: activeTemplate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Test email failed.');
      setStatus({ text: `Test ${kind} email sent to ${data.sentTo}.` });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Failed to send test email.',
        isError: true,
      });
    } finally {
      setTesting(false);
    }
  }

  const previewHtml = useMemo(() => {
    const dateLabel = event.starts_at
      ? new Date(event.starts_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
      : '24 Oct 2026, 10:00 AM';
    const previewSiteUrl = typeof window !== 'undefined' ? window.location.origin : undefined;

    if (kind === 'ticket') {
      return renderTicketEmailHtml({
        template: activeTemplate,
        ticketCode: 'EC-TEST1234',
        qrSrc: SAMPLE_QR_SVG,
        recipientName: 'Sample Participant',
        eventTitle: event.title,
        eventVenue: event.venue,
        dateLabel,
        category: 'student',
        siteUrl: previewSiteUrl,
      });
    }

    return renderCertificateEmailHtml({
      template: activeTemplate,
      recipientName: 'Sample Participant',
      eventTitle: event.title,
      categoryLabel: 'Participant',
      certificateCode: 'EC-CERT-TEST1234',
      ctaUrl: 'https://edcaitr.vercel.app/events?tab=certificates',
      siteUrl: previewSiteUrl,
    });
  }, [kind, activeTemplate, event.title, event.venue, event.starts_at]);

  return (
    <div className="space-y-4">
      {/* Top Bar: Template Switcher & Actions */}
      <div className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setKind('ticket')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border cursor-pointer ${
              kind === 'ticket'
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] border-[var(--color-2-mood)]'
                : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Ticket Confirmation Email</span>
          </button>
          <button
            type="button"
            onClick={() => setKind('certificate')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border cursor-pointer ${
              kind === 'certificate'
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] border-[var(--color-2-mood)]'
                : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Certificate Email</span>
          </button>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving || testing}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Default</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSendTest()}
            disabled={saving || testing}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Send Test Email to Me</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || testing}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#C01E30] hover:bg-[#9E1625] px-4 py-2 text-xs font-bold text-white border-0 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Template</span>
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            status.isError
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {status.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Mobile Edit/Preview Toggle */}
      <div className="lg:hidden grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1">
        <button
          type="button"
          onClick={() => setMobileView('edit')}
          className={`rounded-lg py-2 text-xs font-semibold border-0 cursor-pointer ${
            mobileView === 'edit' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Edit Fields
        </button>
        <button
          type="button"
          onClick={() => setMobileView('preview')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold border-0 cursor-pointer ${
            mobileView === 'preview' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Live Preview</span>
        </button>
      </div>

      {/* Side-by-Side Editor + Sandboxed Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`${mobileView === 'edit' ? 'block' : 'hidden lg:block'} lg:col-span-6 card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4`}
        >
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Subject Line
            </label>
            <input
              type="text"
              maxLength={160}
              value={activeTemplate.subject}
              onChange={(e) => updateField('subject', e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Header Badge
              </label>
              <input
                type="text"
                maxLength={80}
                value={activeTemplate.badgeText}
                onChange={(e) => updateField('badgeText', e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Accent Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeTemplate.accentColor}
                  onChange={(e) => updateField('accentColor', e.target.value)}
                  className="h-9 w-11 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={activeTemplate.accentColor}
                  onChange={(e) => updateField('accentColor', e.target.value)}
                  className="w-24 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-2 text-xs font-mono text-[var(--text-primary)]"
                />
                <div className="flex items-center gap-1">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() => updateField('accentColor', hex)}
                      className="h-6 w-6 rounded-full border border-black/15 cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <ImageUploadField
            label="Optional Banner Image"
            folder="events"
            value={activeTemplate.bannerImageUrl ?? ''}
            onChange={(url) => updateField('bannerImageUrl', url || null)}
          />

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Greeting / Body Message
              </label>
              <span className="text-[11px] text-[var(--text-muted)]">
                {activeTemplate.introText.length}/800
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={800}
              value={activeTemplate.introText}
              onChange={(e) => updateField('introText', e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] resize-y"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PLACEHOLDERS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertPlaceholder(tok)}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Gate / Event Instructions
            </label>
            <textarea
              rows={2}
              maxLength={800}
              value={activeTemplate.instructionsText}
              onChange={(e) => updateField('instructionsText', e.target.value)}
              placeholder="e.g. Report 20 minutes early with college photo ID."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Footer Note
            </label>
            <input
              type="text"
              maxLength={240}
              value={activeTemplate.footerNote}
              onChange={(e) => updateField('footerNote', e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 text-xs text-[var(--text-secondary)]">
            <div className="font-semibold text-[var(--text-primary)] mb-1">
              Default Sign-off (locked on all emails)
            </div>
            <div className="leading-relaxed">
              Best regards,
              <br />
              <strong>Anvesh Rathore</strong>
              <br />
              Core Team,
              <br />
              Entrepreneurship Development Cell · <span className="font-mono">edc-logo-light.png</span>
            </div>
          </div>
        </div>

        <div
          className={`${mobileView === 'preview' ? 'block' : 'hidden lg:block'} lg:col-span-6 card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-2`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] px-1">
            <span>Live Email Preview</span>
            <span className="text-[11px] text-[var(--text-muted)]">Sandboxed HTML</span>
          </div>
          <iframe
            title="Email Template Preview"
            sandbox=""
            srcDoc={previewHtml}
            className="w-full min-h-[560px] rounded-xl border border-[var(--border-hairline)] bg-[#FAFAFC]"
          />
        </div>
      </div>
    </div>
  );
}
