import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireWorkspacePageAuth } from '../../../../../lib/analytics/workspacePageAuth';
import { createAdminClient } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import RegistrationsAdminClient from './RegistrationsAdminClient';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventRegistrationsAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, supabase } = await requireWorkspacePageAuth();
  const admin = createAdminClient();

  const [identity, { data: event }, { data: regs }, { data: canManage }] = await Promise.all([
    getMemberHeaderContext(userId),
    admin.from('events').select('id, title, slug, status, is_paid, event_kind, enabled_modules').eq('id', id).maybeSingle(),
    admin
      .from('registrations')
      .select(`
        id, status, payment_status, payment_ref, participant_category, organization, created_at,
        profiles!user_id(full_name, college),
        attendance_logs(checked_in_at)
      `)
      .eq('event_id', id)
      .order('created_at', { ascending: false }),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: userId }),
  ]);

  if (!event) notFound();

  const normalized = (regs ?? []).map((r) => {
    const p = Array.isArray(r.profiles) ? (r.profiles[0] ?? null) : (r.profiles ?? null);
    const att = Array.isArray(r.attendance_logs)
      ? (r.attendance_logs[0] ?? null)
      : (r.attendance_logs ?? null);
    return {
      id: String(r.id),
      status: String(r.status),
      payment_status: String(r.payment_status),
      payment_ref: r.payment_ref ? String(r.payment_ref) : null,
      participant_category: String(r.participant_category),
      organization: r.organization ? String(r.organization) : p?.college ? String(p.college) : null,
      full_name: p?.full_name ? String(p.full_name) : 'Participant',
      checked_in_at: att?.checked_in_at ? String(att.checked_in_at) : null,
    };
  });

  const confirmedCount = normalized.filter((r) => r.status === 'confirmed').length;
  const checkedInCount = normalized.filter((r) => Boolean(r.checked_in_at)).length;
  const pendingPayment = normalized.filter((r) => r.payment_status === 'pending_verification').length;

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Link
                href={`/workspace/events/${id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline mb-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{event.title}</span>
              </Link>
              <h1 className="m-0 font-display text-[26px] sm:text-[32px] font-medium leading-[1.12] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
                Registrations
              </h1>
              <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                Attendee ticket passes, payment verification, and manual check-in status
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <a
                  href={`/api/events/${id}/exports/badges`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-4 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] no-underline hover:opacity-85"
                >
                  Print QR Badges (PDF)
                </a>
              )}
              <Link
                href={`/workspace/events/${id}/checkin`}
                className="inline-flex items-center rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-2 text-xs font-medium text-white no-underline"
              >
                QR Check-in →
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-8 pt-1">
            <div>
              <div className="font-display text-[30px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                {normalized.length}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Total</div>
            </div>
            <div>
              <div className="font-display text-[30px] font-light leading-none tabular-nums text-emerald-700 dark:text-emerald-400">
                {confirmedCount}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Confirmed</div>
            </div>
            <div>
              <div className="font-display text-[30px] font-light leading-none tabular-nums text-[#C51E2E]">
                {checkedInCount}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Checked In</div>
            </div>
            {event.is_paid && (
              <div>
                <div className="font-display text-[30px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                  {pendingPayment}
                </div>
                <div className="mt-1 text-[11px] text-[#777570]">Pending Payment</div>
              </div>
            )}
          </div>

          <EventSubNav
            eventId={id}
            slug={event.status !== 'draft' ? event.slug : undefined}
            eventKind={event.event_kind}
            enabledModules={event.enabled_modules}
            canManage={Boolean(canManage)}
          />
        </section>

        <section>
          <RegistrationsAdminClient
            eventId={id}
            registrations={normalized}
            canVerifyPayments={Boolean(canManage)}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
