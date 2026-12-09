import { NextResponse } from 'next/server';
import { createAdminClient, getSessionAuth } from '../../../../lib/auth/authorization';
import {
  normalizeCertificateLayout,
  type CertificateTemplateRecord,
  type IssuedCertificateItem,
} from '../../../../lib/certificates/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const sessionUser = await getSessionAuth();
  if (!sessionUser) {
    return NextResponse.json(
      { authenticated: false, certificates: [] },
      { status: 401 }
    );
  }

  const admin = createAdminClient();
  const [certsRes, profileRes] = await Promise.all([
    admin
      .from('certificates')
      .select(
        'id, event_id, user_id, certificate_code, title, recipient_name, category_label, issued_at, events(title, slug, starts_at, parent_event_id)'
      )
      .eq('user_id', sessionUser.id)
      .order('issued_at', { ascending: false }),
    admin
      .from('profiles')
      .select('full_name')
      .eq('id', sessionUser.id)
      .maybeSingle(),
  ]);

  if (certsRes.error) {
    return NextResponse.json({ error: certsRes.error.message }, { status: 500 });
  }

  const rawCerts = certsRes.data ?? [];
  const eventIds = Array.from(new Set(rawCerts.map((c) => c.event_id)));
  const templateByEvent = new Map<string, CertificateTemplateRecord>();

  if (eventIds.length > 0) {
    const { data: templates } = await admin
      .from('certificate_templates')
      .select('id, event_id, template_url, canvas_width, canvas_height, layout_config')
      .in('event_id', eventIds);

    for (const t of templates ?? []) {
      templateByEvent.set(t.event_id, {
        id: t.id,
        event_id: t.event_id,
        template_url: t.template_url,
        canvas_width: t.canvas_width,
        canvas_height: t.canvas_height,
        layout_config: normalizeCertificateLayout(t.layout_config),
      });
    }
  }

  const parentEventIds = Array.from(
    new Set(
      rawCerts
        .map((c) => {
          const ev = Array.isArray(c.events) ? c.events[0] : c.events;
          return (ev as { parent_event_id?: string | null } | null)?.parent_event_id ?? null;
        })
        .filter((id): id is string => Boolean(id))
    )
  );
  const parentTitleById = new Map<string, string>();
  if (parentEventIds.length > 0) {
    const { data: parentEvents } = await admin
      .from('events')
      .select('id, title')
      .in('id', parentEventIds);
    for (const pe of parentEvents ?? []) {
      parentTitleById.set(pe.id, pe.title);
    }
  }

  const profileName = profileRes.data?.full_name?.trim() || '';

  const certificates = rawCerts.map((c) => {
    const ev = Array.isArray(c.events) ? c.events[0] : c.events;
    const parentEventId = (ev as { parent_event_id?: string | null } | null)?.parent_event_id ?? null;
    const item: IssuedCertificateItem & {
      parent_event_id: string | null;
      parent_event_title: string | null;
    } = {
      id: c.id,
      event_id: c.event_id,
      user_id: c.user_id,
      certificate_code: c.certificate_code,
      title: c.title,
      recipient_name: c.recipient_name?.trim() || profileName || 'Participant',
      category_label: c.category_label?.trim() || 'Participant',
      issued_at: c.issued_at,
      event_title: ev?.title ?? 'EDC Acropolis Event',
      event_slug: ev?.slug ?? null,
      event_date: ev?.starts_at ?? null,
      parent_event_id: parentEventId,
      parent_event_title: parentEventId ? (parentTitleById.get(parentEventId) ?? null) : null,
      template: templateByEvent.get(c.event_id) ?? null,
    };
    return item;
  });

  return NextResponse.json(
    {
      authenticated: true,
      certificates,
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
