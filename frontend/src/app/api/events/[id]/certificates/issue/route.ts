import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createAdminClient, getUserContext, requireRole } from '../../../../../../lib/auth/authorization';
import { CACHE_TAGS, invalidateCacheTags } from '../../../../../../lib/cache/tags';
import { processCertificateEmailBatch } from '../../../../../../lib/certificates/emailBatcher';

export const dynamic = 'force-dynamic';

interface RecipientInput {
  registrationId?: string;
  userId: string;
  email?: string;
  recipientName?: string;
}

interface IssueBody {
  templateId?: string;
  categoryLabel?: string;
  title?: string;
  only_attended?: boolean;
  retryFailed?: boolean;
  recipients?: RecipientInput[];
}

interface QueueCounts {
  sent: number;
  pending: number;
  failed: number;
}

async function getEventQueueCounts(
  admin: ReturnType<typeof createAdminClient>,
  eventId: string
): Promise<QueueCounts> {
  const [sentRes, pendingRes, failedRes] = await Promise.all([
    admin
      .from('certificate_email_queue')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', eventId)
      .eq('status', 'sent'),
    admin
      .from('certificate_email_queue')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', eventId)
      .eq('status', 'pending'),
    admin
      .from('certificate_email_queue')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', eventId)
      .eq('status', 'failed'),
  ]);

  return {
    sent: sentRes.count ?? 0,
    pending: pendingRes.count ?? 0,
    failed: failedRes.count ?? 0,
  };
}

async function resolveMissingEmails(
  admin: ReturnType<typeof createAdminClient>,
  userIds: string[]
): Promise<Map<string, string>> {
  const emailMap = new Map<string, string>();
  if (userIds.length === 0) return emailMap;

  if (userIds.length <= 10) {
    await Promise.all(
      userIds.map(async (uid) => {
        const { data } = await admin.auth.admin.getUserById(uid);
        if (data?.user?.email) {
          emailMap.set(uid, data.user.email);
        }
      })
    );
    return emailMap;
  }

  let page = 1;
  const needed = new Set(userIds);
  while (needed.size > 0) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      if (needed.has(u.id) && u.email) {
        emailMap.set(u.id, u.email);
        needed.delete(u.id);
      }
    }
    if (data.users.length < 1000) break;
    page += 1;
  }
  return emailMap;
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
  const { data: canAccess } = await admin.rpc('can_access_event_workspace', {
    p_event_id: eventId,
    p_user_id: ctx!.id,
  });
  if (!canAccess) {
    return NextResponse.json(
      { error: 'Only assigned workspace members or Event Leads can inspect certificate queues.' },
      { status: 403 }
    );
  }

  const [queueCounts, failedRes] = await Promise.all([
    getEventQueueCounts(admin, eventId),
    admin
      .from('certificate_email_queue')
      .select('id, recipient_email, recipient_name, last_error, attempts, updated_at')
      .eq('event_id', eventId)
      .eq('status', 'failed')
      .order('updated_at', { ascending: false })
      .limit(10),
  ]);

  return NextResponse.json({
    ok: true,
    queueCounts,
    recentFailed: failedRes.data ?? [],
  });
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
  let body: IssueBody;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const admin = createAdminClient();
  const [{ data: canManage }, { data: eventRow, error: eventErr }] = await Promise.all([
    admin.rpc('can_manage_event', {
      p_event_id: eventId,
      p_user_id: ctx!.id,
    }),
    admin
      .from('events')
      .select('id, title')
      .eq('id', eventId)
      .maybeSingle(),
  ]);

  if (!canManage) {
    return NextResponse.json(
      { error: 'Only Event Leads (SPOCs), Advisors, or the Director can issue certificates.' },
      { status: 403 }
    );
  }

  if (eventErr || !eventRow) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  // Retry failed emails mode
  if (body.retryFailed) {
    await admin
      .from('certificate_email_queue')
      .update({ status: 'pending', last_error: null })
      .eq('event_id', eventId)
      .eq('status', 'failed');

    const batchResult = await processCertificateEmailBatch({ eventId });
    const queueCounts = await getEventQueueCounts(admin, eventId);

    return NextResponse.json({
      ok: true,
      issuedCount: 0,
      emailedNow: batchResult.sent,
      queuedForTomorrow: queueCounts.pending,
      failedCount: queueCounts.failed,
      queueCounts,
    });
  }

  const categoryLabel = body.categoryLabel?.trim() || 'Participant';
  const title = body.title?.trim() || `Certificate of ${categoryLabel}`;

  // Targeted recipients mode
  if (Array.isArray(body.recipients) && body.recipients.length > 0) {
    const dedupedMap = new Map<string, RecipientInput>();
    for (const r of body.recipients) {
      if (r && typeof r.userId === 'string' && r.userId.trim()) {
        dedupedMap.set(r.userId.trim(), {
          ...r,
          userId: r.userId.trim(),
        });
      }
    }
    const recipients = Array.from(dedupedMap.values());
    if (recipients.length === 0) {
      return NextResponse.json({ error: 'No valid recipients provided.' }, { status: 400 });
    }

    const userIds = recipients.map((r) => r.userId);
    const missingNameIds = recipients
      .filter((r) => !r.recipientName?.trim())
      .map((r) => r.userId);
    const missingEmailIds = recipients
      .filter((r) => !r.email?.trim())
      .map((r) => r.userId);

    const [existingCertsRes, profilesRes, fallbackEmails] = await Promise.all([
      admin
        .from('certificates')
        .select('id, user_id, certificate_code')
        .eq('event_id', eventId)
        .in('user_id', userIds),
      missingNameIds.length > 0
        ? admin.from('profiles').select('id, full_name').in('id', missingNameIds)
        : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
      resolveMissingEmails(admin, missingEmailIds),
    ]);

    const existingCodeByUser = new Map<string, string>();
    for (const c of existingCertsRes.data ?? []) {
      existingCodeByUser.set(c.user_id, c.certificate_code);
    }
    const profileNameByUser = new Map<string, string>();
    for (const p of profilesRes.data ?? []) {
      if (p.full_name?.trim()) profileNameByUser.set(p.id, p.full_name.trim());
    }

    const certUpsertRows = recipients.map((r) => {
      const code =
        existingCodeByUser.get(r.userId) ??
        `CERT-${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
      const recipientName =
        r.recipientName?.trim() || profileNameByUser.get(r.userId) || 'Participant';

      return {
        event_id: eventId,
        user_id: r.userId,
        certificate_code: code,
        title,
        recipient_name: recipientName,
        category_label: categoryLabel,
        issued_by: ctx!.id,
      };
    });

    const { data: upsertedCerts, error: upsertErr } = await admin
      .from('certificates')
      .upsert(certUpsertRows, { onConflict: 'event_id,user_id' })
      .select('id, user_id, certificate_code, title, recipient_name, category_label');

    if (upsertErr || !upsertedCerts) {
      return NextResponse.json(
        { error: upsertErr?.message || 'Failed to issue certificates.' },
        { status: 400 }
      );
    }

    const emailByUser = new Map<string, string>();
    for (const r of recipients) {
      const em = r.email?.trim() || fallbackEmails.get(r.userId);
      if (em) emailByUser.set(r.userId, em);
    }

    const notificationRows = upsertedCerts.map((cert) => ({
      user_id: cert.user_id,
      title: `Certificate Issued: ${eventRow.title}`,
      description: `Your ${cert.category_label} certificate (${cert.certificate_code}) is ready to preview and download.`,
      category: 'event',
      href: '/events?tab=certificates',
      is_read: false,
    }));

    const queueRows = upsertedCerts
      .map((cert) => {
        const email = emailByUser.get(cert.user_id);
        if (!email) return null;
        return {
          certificate_id: cert.id,
          event_id: eventId,
          user_id: cert.user_id,
          recipient_email: email,
          recipient_name: cert.recipient_name || 'Participant',
          event_title: eventRow.title,
          category_label: cert.category_label || categoryLabel,
          certificate_code: cert.certificate_code,
          status: 'pending',
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    await Promise.all([
      notificationRows.length > 0
        ? admin.from('user_notifications').insert(notificationRows)
        : Promise.resolve(),
      queueRows.length > 0
        ? admin
            .from('certificate_email_queue')
            .upsert(queueRows, { onConflict: 'certificate_id', ignoreDuplicates: true })
        : Promise.resolve(),
      admin.from('audit_log').insert({
        actor_id: ctx!.id,
        event: 'certificate_issued',
        target_id: eventId,
        target_type: 'event',
        detail: { issued_count: upsertedCerts.length, category_label: categoryLabel },
      }),
    ]);

    const batchResult = await processCertificateEmailBatch({ eventId });
    const queueCounts = await getEventQueueCounts(admin, eventId);

    invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.NOTIFICATIONS);
    revalidatePath('/events');
    revalidatePath('/portal/certificates');

    return NextResponse.json({
      ok: true,
      issued_count: upsertedCerts.length,
      issuedCount: upsertedCerts.length,
      emailedNow: batchResult.sent,
      queuedForTomorrow: queueCounts.pending,
      failedCount: queueCounts.failed,
      queueCounts,
    });
  }

  // Legacy RPC mode ({ title?, only_attended? })
  const { data, error } = await admin.rpc('issue_event_certificates', {
    p_event_id: eventId,
    p_issuer_id: ctx!.id,
    p_title: body.title ?? 'Certificate of Participation',
    p_only_attended: body.only_attended ?? true,
  });

  if (error) {
    const status = error.message.includes('Only Event Leads') ? 403 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  const { data: eventCerts } = await admin
    .from('certificates')
    .select('id, user_id, certificate_code, recipient_name, category_label, profiles!user_id(full_name)')
    .eq('event_id', eventId);

  if (eventCerts && eventCerts.length > 0) {
    const [{ data: existingQueued }, missingEmails] = await Promise.all([
      admin.from('certificate_email_queue').select('certificate_id').eq('event_id', eventId),
      resolveMissingEmails(
        admin,
        eventCerts.map((c) => c.user_id)
      ),
    ]);

    const queuedIds = new Set((existingQueued ?? []).map((q) => q.certificate_id));
    const newlyIssuedCerts = eventCerts.filter((c) => !queuedIds.has(c.id));

    const notifRows = newlyIssuedCerts.map((c) => ({
      user_id: c.user_id,
      title: `Certificate Issued: ${eventRow.title}`,
      description: `Your ${c.category_label || 'Participant'} certificate (${c.certificate_code}) is ready to preview and download.`,
      category: 'event',
      href: '/events?tab=certificates',
      is_read: false,
    }));

    const queueRows = eventCerts
      .map((c) => {
        const email = missingEmails.get(c.user_id);
        if (!email) return null;
        const prof = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
        return {
          certificate_id: c.id,
          event_id: eventId,
          user_id: c.user_id,
          recipient_email: email,
          recipient_name: c.recipient_name || prof?.full_name || 'Participant',
          event_title: eventRow.title,
          category_label: c.category_label || 'Participant',
          certificate_code: c.certificate_code,
          status: 'pending',
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    await Promise.all([
      notifRows.length > 0 ? admin.from('user_notifications').insert(notifRows) : Promise.resolve(),
      queueRows.length > 0
        ? admin
            .from('certificate_email_queue')
            .upsert(queueRows, { onConflict: 'certificate_id', ignoreDuplicates: true })
        : Promise.resolve(),
    ]);
  }

  const batchResult = await processCertificateEmailBatch({ eventId });
  const queueCounts = await getEventQueueCounts(admin, eventId);

  invalidateCacheTags(CACHE_TAGS.EVENTS, CACHE_TAGS.NOTIFICATIONS);
  revalidatePath('/events');
  revalidatePath('/portal/certificates');

  const issuedCount = Number((data as { issued_count?: number } | null)?.issued_count ?? 0);

  return NextResponse.json({
    ok: true,
    ...data,
    issuedCount,
    emailedNow: batchResult.sent,
    queuedForTomorrow: queueCounts.pending,
    failedCount: queueCounts.failed,
    queueCounts,
  });
}
