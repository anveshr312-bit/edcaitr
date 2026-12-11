import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { UtensilsCrossed } from 'lucide-react';
import { createClient } from '../../../../lib/supabase/server';
import { generateQrDataUrl } from '../../../../lib/tickets/email';
import {
  generateCouponsForRegistration,
  parseEventFoodConfig,
} from '../../../../lib/events/foodCoupons';
import { getRedemptionsForRegistration } from '../../../../lib/events/foodCouponsServer';
import TicketPrinterClient from './TicketPrinterClient';
import FoodCouponsSection from './FoodCouponsSection';

export const dynamic = 'force-dynamic';

export default async function RegistrationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const [{ data: reg }, { data: profile }] = await Promise.all([
    supabase
      .from('registrations')
      .select(`
        id, status, payment_status, payment_ref, participant_category, event_id,
        events(id, title, slug, venue, starts_at, published_social_links),
        tickets(ticket_code, qr_token, email_sent_at),
        attendance_logs(checked_in_at)
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('profiles').select('full_name').eq('id', user.id).single(),
  ]);

  if (!reg) notFound();

  const ev = Array.isArray(reg.events) ? reg.events[0] : reg.events;
  const ticket = Array.isArray(reg.tickets) ? reg.tickets[0] : reg.tickets;
  const att = Array.isArray(reg.attendance_logs) ? reg.attendance_logs[0] : reg.attendance_logs;

  const qrDataUrl = ticket?.qr_token ? await generateQrDataUrl(ticket.qr_token) : null;

  // Load food coupons if enabled for this event (via admin reader so participants always see redemption logs)
  const foodConfig = parseEventFoodConfig(ev);
  let coupons: ReturnType<typeof generateCouponsForRegistration> = [];
  if (foodConfig.enabled && ev?.id) {
    const redemptions = await getRedemptionsForRegistration(ev.id, reg.id);

    coupons = generateCouponsForRegistration({
      eventId: ev.id,
      eventTitle: ev.title,
      registrationId: reg.id,
      userId: user.id,
      participantName: profile?.full_name || user.email || 'Participant',
      config: foodConfig,
      redemptions,
    });
  }

  return (
    <div className="mx-auto w-full max-w-[560px] px-3 py-3 sm:px-6 sm:py-8 space-y-3">
      {/* Live Breadcrumb, Status Badges & Admission Pass */}
      <TicketPrinterClient
        registrationId={reg.id}
        initialStatus={reg.status}
        initialCheckedInAt={att?.checked_in_at ?? null}
        eventTitle={ev?.title ?? 'EDC AITR Event'}
        eventVenue={ev?.venue ?? null}
        eventStartsAt={ev?.starts_at ?? null}
        attendeeName={profile?.full_name || user.email || 'Participant'}
        category={reg.participant_category}
        ticketCode={ticket?.ticket_code ?? null}
        qrDataUrl={qrDataUrl}
        qrToken={ticket?.qr_token ?? null}
        emailSentAt={ticket?.email_sent_at ?? null}
      />

      {/* Food Coupons Section if meals are enabled */}
      {coupons.length > 0 && (
        <div className="pt-2">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--color-2-mood)]">
            <UtensilsCrossed className="h-3.5 w-3.5 text-emerald-600" />
            <span>Event Food Coupons</span>
          </div>
          <FoodCouponsSection initialCoupons={coupons} registrationId={reg.id} />
        </div>
      )}
    </div>
  );
}
