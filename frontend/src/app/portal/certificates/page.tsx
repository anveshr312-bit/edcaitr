import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Award } from 'lucide-react';
import { createClient } from '../../../lib/supabase/server';
import { redirectIfPendingApplication } from '../../../lib/auth/postLoginRoute';
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  type CertificateLayoutConfig,
  type CertificateTemplateRecord,
  type IssuedCertificateItem,
} from '../../../lib/certificates/renderCertificate';
import { PortalCertificatesClient } from '../../../components/portal/PortalCertificatesClient';

export const dynamic = 'force-dynamic';

export default async function ParticipantCertificatesPage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account?next=/portal/certificates');
  await redirectIfPendingApplication(user.id);

  const [profileRes, certsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('certificates')
      .select(
        'id, event_id, user_id, certificate_code, title, recipient_name, category_label, issued_at, events(id, title, slug, starts_at, parent_event_id)'
      )
      .eq('user_id', user.id)
      .order('issued_at', { ascending: false }),
  ]);

  let rawCerts: any[] = certsRes.data ?? [];

  // Fallback query if new recipient_name / category_label columns are not yet present
  if (certsRes.error) {
    const fallbackRes = await supabase
      .from('certificates')
      .select(
        'id, event_id, user_id, certificate_code, title, issued_at, events(id, title, slug, starts_at, parent_event_id)'
      )
      .eq('user_id', user.id)
      .order('issued_at', { ascending: false });
    rawCerts = fallbackRes.data ?? [];
  }

  const eventIds = Array.from(
    new Set(
      rawCerts
        .map((c) => c.event_id as string | undefined)
        .filter((id): id is string => Boolean(id))
    )
  );

  const templateMap = new Map<string, CertificateTemplateRecord>();
  if (eventIds.length > 0) {
    try {
      const { data: templates, error: tmplErr } = await supabase
        .from('certificate_templates')
        .select(
          'id, event_id, template_url, canvas_width, canvas_height, layout_config'
        )
        .in('event_id', eventIds);

      if (!tmplErr && Array.isArray(templates)) {
        for (const tmpl of templates) {
          templateMap.set(tmpl.event_id, {
            id: tmpl.id,
            event_id: tmpl.event_id,
            template_url: tmpl.template_url,
            canvas_width: tmpl.canvas_width || 3000,
            canvas_height: tmpl.canvas_height || 2121,
            layout_config: {
              ...DEFAULT_CERTIFICATE_LAYOUT,
              ...((tmpl.layout_config as Partial<CertificateLayoutConfig>) ?? {}),
            },
          });
        }
      }
    } catch {
      // Graceful fallback when certificate_templates table is not yet migrated
    }
  }

  const fallbackName =
    profileRes.data?.full_name ||
    (typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    user.email?.split('@')[0] ||
    'Participant';

  const parentIds = Array.from(
    new Set(
      rawCerts
        .map((c) => {
          const ev = Array.isArray(c.events) ? c.events[0] : c.events;
          return ev?.parent_event_id as string | undefined;
        })
        .filter((id): id is string => Boolean(id))
    )
  );

  const parentTitleMap = new Map<string, string>();
  if (parentIds.length > 0) {
    try {
      const { data: parents } = await supabase
        .from('events')
        .select('id, title')
        .in('id', parentIds);
      if (Array.isArray(parents)) {
        for (const p of parents) {
          if (p.id && p.title) parentTitleMap.set(p.id, p.title);
        }
      }
    } catch {
      // Graceful fallback
    }
  }

  const items: IssuedCertificateItem[] = rawCerts.map((c) => {
    const ev = Array.isArray(c.events) ? c.events[0] : c.events;
    const parentEventId = ev?.parent_event_id ?? null;
    return {
      id: c.id,
      event_id: c.event_id ?? ev?.id ?? '',
      user_id: c.user_id ?? user.id,
      certificate_code: c.certificate_code,
      title: c.title || 'Certificate of Participation',
      recipient_name:
        (typeof c.recipient_name === 'string' && c.recipient_name.trim()) ||
        fallbackName,
      category_label:
        (typeof c.category_label === 'string' && c.category_label.trim()) ||
        c.title ||
        'Participant',
      issued_at: c.issued_at,
      event_title: ev?.title ?? 'EDC Acropolis Event',
      event_slug: ev?.slug ?? null,
      event_date: ev?.starts_at ?? null,
      parent_event_id: parentEventId,
      parent_event_title: parentEventId ? parentTitleMap.get(parentEventId) ?? null : null,
      template: templateMap.get(c.event_id) ?? null,
    };
  });

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-8 sm:px-6 sm:py-12">
      {/* Top Breadcrumb */}
      <div className="mb-6 flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link
          href="/portal"
          className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#C01E30]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Portal</span>
        </Link>
        <span>/</span>
        <span className="font-semibold text-[var(--color-2-mood)]">
          Certificates
        </span>
      </div>

      {/* Header Card */}
      <div className="mb-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-3 py-1 text-xs font-semibold text-[#C01E30] dark:text-[#E67C87]">
          <Award className="h-3.5 w-3.5" />
          <span>Verified Credentials</span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--color-2-mood)] sm:text-3xl">
          Your Verified Certificates
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Preview and download official PNG or print-ready PDF achievement
          credentials and participation certificates for completed EDC Acropolis
          summits, hackathons, and bootcamps.
        </p>
      </div>

      <PortalCertificatesClient certificates={items} />
    </div>
  );
}
