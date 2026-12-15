import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireWorkspacePageAuth } from '../../../../../lib/analytics/workspacePageAuth';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import { createAdminClient } from '../../../../../lib/auth/authorization';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import EventCertificatesClient, {
  type CertificateLayoutConfig,
  type CertificateQueueCounts,
  type CertificateRosterRow,
  type CertificateTemplateRecord,
} from '../../../../../components/workspace/EventCertificatesClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

async function loadUserEmailMap(): Promise<Map<string, string>> {
  const emailMap = new Map<string, string>();
  try {
    const admin = createAdminClient();
    let page = 1;
    const perPage = 1000;
    while (page <= 10) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error || !data?.users?.length) break;
      for (const u of data.users) {
        if (u.id && u.email) {
          emailMap.set(u.id, u.email);
        }
      }
      if (data.users.length < perPage) break;
      page += 1;
    }
  } catch {
    // Admin client unavailable or auth lookup failed; roster degrades gracefully
  }
  return emailMap;
}

export default async function EventCertificatesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, supabase } = await requireWorkspacePageAuth();

  const admin = createAdminClient();
  const [
    identityRes,
    eventRes,
    canManageRes,
    regsRes,
    emailMapRes,
    tplRes,
    certsRes,
    queueRes,
  ] = await Promise.allSettled([
    getMemberHeaderContext(userId),
    supabase
      .from('events')
      .select('id, title, slug, starts_at, status, event_kind, enabled_modules')
      .eq('id', id)
      .maybeSingle(),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: userId }),
    supabase
      .from('registrations')
      .select(`
        id, user_id, status,
        profiles!user_id(full_name),
        attendance_logs(checked_in_at)
      `)
      .eq('event_id', id)
      .order('created_at', { ascending: false }),
    loadUserEmailMap(),
    supabase
      .from('certificate_templates')
      .select('id, event_id, template_url, canvas_width, canvas_height, layout_config')
      .eq('event_id', id)
      .maybeSingle(),
    supabase
      .from('certificates')
      .select('user_id, recipient_name, category_label, certificate_code, issued_at')
      .eq('event_id', id),
    admin
      .from('certificate_email_queue')
      .select('status')
      .eq('event_id', id),
  ]);

  if (identityRes.status !== 'fulfilled') {
    throw identityRes.reason;
  }
  const identity = identityRes.value;
  const event = eventRes.status === 'fulfilled' ? eventRes.value.data : null;
  const canManage = canManageRes.status === 'fulfilled' ? canManageRes.value.data : false;
  const regs = regsRes.status === 'fulfilled' ? regsRes.value.data : [];
  const emailMap = emailMapRes.status === 'fulfilled' ? emailMapRes.value : new Map<string, string>();

  if (!event) notFound();

  let initialTemplate: CertificateTemplateRecord | null = null;
  if (tplRes.status === 'fulfilled' && !tplRes.value.error && tplRes.value.data) {
    const tpl = tplRes.value.data;
    initialTemplate = {
      id: String(tpl.id),
      event_id: String(tpl.event_id),
      template_url: String(tpl.template_url),
      canvas_width: Number(tpl.canvas_width) || 3000,
      canvas_height: Number(tpl.canvas_height) || 2121,
      layout_config: (tpl.layout_config ?? {}) as CertificateLayoutConfig,
    };
  }

  const certByUserId = new Map<
    string,
    {
      certificateCode: string;
      recipientName: string | null;
      categoryLabel: string;
      issuedAt: string;
    }
  >();

  if (certsRes.status === 'fulfilled' && !certsRes.value.error && certsRes.value.data) {
    for (const c of certsRes.value.data) {
      certByUserId.set(String(c.user_id), {
        certificateCode: String(c.certificate_code),
        recipientName: c.recipient_name ? String(c.recipient_name) : null,
        categoryLabel: c.category_label ? String(c.category_label) : 'Participant',
        issuedAt: String(c.issued_at),
      });
    }
  } else {
    try {
      const { data: legacyCerts } = await supabase
        .from('certificates')
        .select('user_id, title, certificate_code, issued_at')
        .eq('event_id', id);

      for (const c of legacyCerts ?? []) {
        certByUserId.set(String(c.user_id), {
          certificateCode: String(c.certificate_code),
          recipientName: null,
          categoryLabel: c.title ? String(c.title) : 'Participant',
          issuedAt: String(c.issued_at),
        });
      }
    } catch {
      // Certificates query failed; proceed with empty map
    }
  }

  const queueCounts: CertificateQueueCounts = { sent: 0, pending: 0, failed: 0 };
  if (queueRes.status === 'fulfilled' && !queueRes.value.error && queueRes.value.data) {
    for (const row of queueRes.value.data) {
      if (row.status === 'sent') queueCounts.sent += 1;
      else if (row.status === 'pending') queueCounts.pending += 1;
      else if (row.status === 'failed') queueCounts.failed += 1;
    }
  }

  const roster: CertificateRosterRow[] = (regs ?? []).map((r) => {
    const p = Array.isArray(r.profiles) ? (r.profiles[0] ?? null) : (r.profiles ?? null);
    const att = Array.isArray(r.attendance_logs)
      ? (r.attendance_logs[0] ?? null)
      : (r.attendance_logs ?? null);
    const regUserId = String(r.user_id);

    return {
      registrationId: String(r.id),
      userId: regUserId,
      email: emailMap.get(regUserId) ?? '',
      profileName: p?.full_name ? String(p.full_name) : 'Participant',
      status: String(r.status),
      checkedInAt: att?.checked_in_at ? String(att.checked_in_at) : null,
      existingCert: certByUserId.get(regUserId) ?? null,
    };
  });

  const checkedInCount = roster.filter((r) => Boolean(r.checkedInAt)).length;

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Link
                href={`/workspace/events/${id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline mb-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{event.title}</span>
              </Link>
              <h1 className="m-0 font-display text-[26px] sm:text-[32px] font-medium leading-[1.12] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
                Certificates Studio
              </h1>
              <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                Upload a Canva PNG template, position fields visually, customize recipient names, and issue certificates with queued email delivery.
              </p>
            </div>

            <div className="flex items-end gap-7">
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {roster.length}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Registered</div>
              </div>
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums text-emerald-700 dark:text-emerald-400">
                  {checkedInCount}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Checked In</div>
              </div>
              <div>
                <div className="font-display text-[28px] font-light leading-none tabular-nums text-[#C51E2E]">
                  {certByUserId.size}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Issued</div>
              </div>
            </div>
          </div>

          <EventSubNav
            eventId={id}
            slug={event.status !== 'draft' ? event.slug : undefined}
            eventKind={event.event_kind}
            enabledModules={event.enabled_modules}
            canManage={Boolean(canManage)}
          />
        </section>

        <EventCertificatesClient
          event={{
            id: String(event.id),
            title: String(event.title),
            slug: event.slug ? String(event.slug) : null,
            startsAt: event.starts_at ? String(event.starts_at) : null,
            status: String(event.status),
          }}
          canManage={Boolean(canManage)}
          initialTemplate={initialTemplate}
          initialQueueCounts={queueCounts}
          roster={roster}
        />
      </div>
    </WorkspaceAmbientShell>
  );
}
