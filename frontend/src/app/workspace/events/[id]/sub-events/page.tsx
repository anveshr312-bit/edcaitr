import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireWorkspacePageAuth } from '../../../../../lib/analytics/workspacePageAuth';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import FlagshipSubEventsClient, {
  type FlagshipSubEvent,
  type DailyCheckinSummary,
} from '../../../../../components/workspace/FlagshipSubEventsClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function FlagshipSubEventsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, supabase } = await requireWorkspacePageAuth();

  const [identity, { data: event }, { data: subEvents }, { data: canManage }] = await Promise.all([
    getMemberHeaderContext(userId),
    supabase
      .from('events')
      .select('id, title, slug, status, event_kind, enabled_modules, starts_at, ends_at, venue')
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('events')
      .select('id, title, slug, status, day_number, access_mode, starts_at, ends_at, venue, is_paid, fee_amount, max_capacity')
      .eq('parent_event_id', id)
      .order('day_number', { ascending: true, nullsFirst: false })
      .order('starts_at', { ascending: true, nullsFirst: false }),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: userId }),
  ]);

  if (!event) notFound();
  if (event.event_kind !== 'flagship') {
    redirect(`/workspace/events/${id}`);
  }

  const childList: FlagshipSubEvent[] = (subEvents ?? []).map((s) => ({
    id: String(s.id),
    title: String(s.title),
    slug: String(s.slug),
    status: String(s.status),
    day_number: s.day_number != null ? Number(s.day_number) : null,
    access_mode: s.access_mode ? String(s.access_mode) : null,
    starts_at: s.starts_at ? String(s.starts_at) : null,
    ends_at: s.ends_at ? String(s.ends_at) : null,
    venue: s.venue ? String(s.venue) : null,
    is_paid: Boolean(s.is_paid),
    fee_amount: s.fee_amount != null ? Number(s.fee_amount) : null,
    max_capacity: s.max_capacity != null ? Number(s.max_capacity) : null,
  }));

  const allEventIds = [id, ...childList.map((c) => c.id)];

  const [{ data: registrations }, { data: checkins }] = await Promise.all([
    supabase
      .from('registrations')
      .select('id, event_id, status, payment_status, amount_paid')
      .in('event_id', allEventIds),
    supabase
      .from('event_checkins')
      .select('id, event_id, day_number')
      .in('event_id', allEventIds),
  ]);

  const regRows = registrations ?? [];
  const totalRegistrations = regRows.filter((r) => r.status !== 'cancelled').length;
  const verifiedRevenue = regRows.reduce((sum, r) => {
    if (r.payment_status === 'verified' && r.amount_paid != null) {
      return sum + Number(r.amount_paid);
    }
    return sum;
  }, 0);

  const dayMap = new Map<number, number>();
  for (const c of checkins ?? []) {
    const day = c.day_number != null ? Number(c.day_number) : 1;
    dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
  }
  const dailyCheckins: DailyCheckinSummary[] = Array.from(dayMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([day_number, count]) => ({ day_number, count }));

  const totalCheckins = (checkins ?? []).length;

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/workspace/events/${id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{event.title}</span>
            </Link>
          </div>

          <h1 className="m-0 font-display text-[24px] sm:text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
            Flagship Sub-Events
          </h1>

          <EventSubNav
            eventId={id}
            slug={event.status !== 'draft' ? event.slug : undefined}
            eventKind={event.event_kind}
            enabledModules={event.enabled_modules}
            canManage={Boolean(canManage)}
          />
        </section>

        <FlagshipSubEventsClient
          parentEvent={{
            id: event.id,
            title: event.title,
            starts_at: event.starts_at,
            venue: event.venue,
          }}
          initialSubEvents={childList}
          summary={{
            totalRegistrations,
            totalCheckins,
            verifiedRevenue,
            dailyCheckins,
          }}
        />
      </div>
    </WorkspaceAmbientShell>
  );
}
