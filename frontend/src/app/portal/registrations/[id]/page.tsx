import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  QrCode,
  Ticket,
  User,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { createClient } from '../../../../lib/supabase/server';
import { generateQrDataUrl } from '../../../../lib/tickets/email';
import {
  generateCouponsForRegistration,
  parseEventFoodConfig,
} from '../../../../lib/events/foodCoupons';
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
  const isConfirmed = reg.status === 'confirmed';

  // Load food coupons if enabled for this event
  const foodConfig = parseEventFoodConfig(ev);
  let coupons: any[] = [];
  if (foodConfig.enabled && ev?.id) {
    const redemptions: Record<string, { redeemed_at: string; redeemed_by?: string }> = {};
    try {
      const { data: logs } = await supabase
        .from('event_manuals')
        .select('title, created_at')
        .eq('event_id', ev.id)
        .like('title', `[FOOD_REDEEM]:EDC-COUPON:${ev.id}:${reg.id}:%`);

      if (logs) {
        for (const log of logs) {
          const token = log.title.replace('[FOOD_REDEEM]:', '');
          redemptions[token] = { redeemed_at: log.created_at };
        }
      }
    } catch {}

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
      {/* Sleek, Compact Breadcrumb & Quick Status Bar */}
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <Link
          href="/portal/registrations"
          className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#C01E30]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>My Registrations</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isConfirmed
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {isConfirmed ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            <span>{isConfirmed ? 'Confirmed' : 'Pending'}</span>
          </span>

          {att && (
            <span className="inline-flex items-center rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 px-2 py-0.5 text-[11px] font-semibold">
              Checked In
            </span>
          )}
        </div>
      </div>

      {/* Hero: Compact Ticket Pass (Zero scrolling on phones) */}
      {ticket && qrDataUrl ? (
        <TicketPrinterClient
          eventTitle={ev?.title ?? 'EDC AITR Event'}
          eventVenue={ev?.venue ?? null}
          eventStartsAt={ev?.starts_at ?? null}
          attendeeName={profile?.full_name || user.email || 'Participant'}
          category={reg.participant_category}
          ticketCode={ticket.ticket_code}
          qrDataUrl={qrDataUrl}
          emailSentAt={ticket.email_sent_at ?? null}
        />
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 text-center sm:p-10">
          <Clock className="mx-auto h-10 w-10 text-amber-500 opacity-80" />
          <h2 className="mt-3 text-sm font-bold text-[var(--color-2-mood)]">
            Registration Under Processing
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)] max-w-sm mx-auto">
            Your admission pass and QR code will be generated once payment confirmation or seat allocation is verified by event administrators.
          </p>
        </div>
      )}

      {/* Food Coupons Section if meals are enabled */}
      {coupons.length > 0 && (
        <div className="pt-2">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--color-2-mood)] uppercase tracking-wider">
            <UtensilsCrossed className="h-3.5 w-3.5 text-emerald-600" />
            <span>Event Food Coupons</span>
          </div>
          <FoodCouponsSection initialCoupons={coupons} registrationId={reg.id} />
        </div>
      )}
    </div>
  );
}
