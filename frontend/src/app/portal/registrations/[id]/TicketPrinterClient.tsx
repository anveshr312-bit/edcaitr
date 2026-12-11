'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReceiptPrinter, type ReceiptPrinterStage } from '../../../../components/ReceiptPrinter';
import StyledQrCode from '../../../../components/ui/StyledQrCode';
import { createClient } from '../../../../lib/supabase/client';
import { ArrowLeft, CheckCircle2, Clock, Download, Printer, RefreshCw, ShieldCheck } from 'lucide-react';

interface Props {
  registrationId: string;
  initialStatus: string;
  initialCheckedInAt: string | null;
  eventTitle: string;
  eventVenue: string | null;
  eventStartsAt: string | null;
  attendeeName: string;
  category: string;
  ticketCode: string | null;
  qrDataUrl: string | null;
  qrToken?: string | null;
  emailSentAt: string | null;
}

export default function TicketPrinterClient({
  registrationId,
  initialStatus,
  initialCheckedInAt,
  eventTitle,
  eventVenue,
  eventStartsAt,
  attendeeName,
  category,
  ticketCode,
  qrDataUrl,
  qrToken,
  emailSentAt,
}: Props) {
  const router = useRouter();
  const [stage, setStage] = useState<ReceiptPrinterStage>('complete');
  const [regStatus, setRegStatus] = useState<string>(initialStatus);
  const [checkedInAt, setCheckedInAt] = useState<string | null>(initialCheckedInAt);

  // Sync if props update via router.refresh()
  useEffect(() => {
    setRegStatus(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    if (initialCheckedInAt) {
      setCheckedInAt(initialCheckedInAt);
    }
  }, [initialCheckedInAt]);

  // Live check-in & approval sync (Supabase Realtime + fast 2s fallback polling)
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function pollStatus() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(`/api/registrations/${registrationId}/status?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;

        if (data.status && data.status !== regStatus) {
          setRegStatus(data.status);
          if (data.status === 'confirmed' && !ticketCode) {
            router.refresh();
          }
        }

        if (data.checked_in && data.checked_in_at) {
          setCheckedInAt((prev) => prev || data.checked_in_at);
        }
      } catch {}
    }

    // Immediate sync on visibility/focus return (e.g. participant switches back to pass tab)
    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pollStatus();
      }
    };
    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    // Subscribe to Supabase Realtime for sub-second gate check-in updates when enabled
    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    if (supabase) {
      channel = supabase
        .channel(`reg-live-${registrationId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'attendance_logs',
            filter: `registration_id=eq.${registrationId}`,
          },
          (payload) => {
            const ts = (payload.new as { checked_in_at?: string })?.checked_in_at || new Date().toISOString();
            setCheckedInAt(ts);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'registrations',
            filter: `id=eq.${registrationId}`,
          },
          (payload) => {
            const nextStatus = (payload.new as { status?: string })?.status;
            if (nextStatus) {
              setRegStatus(nextStatus);
              if (nextStatus === 'confirmed' && !ticketCode) {
                router.refresh();
              }
            }
          }
        )
        .subscribe();
    }

    // Poll every 2s while waiting for check-in or confirmation
    const shouldPoll = !checkedInAt || regStatus !== 'confirmed';
    const interval = shouldPoll ? setInterval(pollStatus, 2000) : null;

    return () => {
      active = false;
      if (interval) clearInterval(interval);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [registrationId, checkedInAt, regStatus, ticketCode, router]);

  function runPrintAnimation() {
    setStage('processing');
    setTimeout(() => setStage('printing'), 150);
    setTimeout(() => setStage('complete'), 600);
  }

  const isConfirmed = regStatus === 'confirmed';
  const isCheckedIn = Boolean(checkedInAt);
  const checkedInTimeLabel = checkedInAt
    ? new Date(checkedInAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const eventDate = eventStartsAt ? new Date(eventStartsAt) : null;
  const dateFormatted = eventDate
    ? eventDate.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : 'Date TBA';

  return (
    <div className="space-y-3">
      {/* Live Breadcrumb & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <Link
          href="/portal/registrations"
          className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#C01E30]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>My Registrations</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
              isConfirmed
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {isConfirmed ? <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} /> : <Clock className="h-3 w-3" strokeWidth={1.5} />}
            <span>{isConfirmed ? 'Confirmed' : 'Pending'}</span>
          </span>

          {isCheckedIn ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-semibold">
              <ShieldCheck className="h-3 w-3" strokeWidth={1.5} />
              <span>Checked in · {checkedInTimeLabel}</span>
            </span>
          ) : isConfirmed ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Live sync</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Hero: Compact Ticket Pass */}
      {ticketCode && qrDataUrl ? (
        <div className="w-full max-w-[360px] mx-auto space-y-2">
          <ReceiptPrinter.Root stage={stage} feedMotion="smooth" animate={true}>
            {/* Sleek Dispenser Slot */}
            <ReceiptPrinter.Machine className="!p-1.5 !rounded-t-xl bg-neutral-900 border-neutral-800">
              <ReceiptPrinter.Header className="!mb-0 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edc-logo-dark.webp"
                    alt="EDC Logo"
                    width={40}
                    height={14}
                    decoding="async"
                    className="h-3 w-auto object-contain"
                  />
                  <span className="text-[10px] font-bold text-neutral-500">
                    Digital Pass
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#c01e30] tabular-nums">
                  #{ticketCode.slice(-6)}
                </span>
              </ReceiptPrinter.Header>
            </ReceiptPrinter.Machine>

            {/* Compact Paper Ticket */}
            <ReceiptPrinter.Output>
              <ReceiptPrinter.Paper className="!px-3 !pt-2.5 !pb-3 text-center bg-white shadow-md">
                {/* Top Bar: Event Name + Category Badge */}
                <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200 gap-2 text-left">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xs font-bold text-neutral-900 leading-tight truncate">
                      {eventTitle}
                    </h2>
                    <span className="text-[9px] text-neutral-500 block truncate">
                      {eventVenue || 'Campus Auditorium'} · {dateFormatted}
                    </span>
                  </div>
                  <span className="shrink-0 inline-block bg-neutral-900 text-white text-[8px] font-bold tracking-widest px-1.5 py-0.5 rounded uppercase">
                    {category.toUpperCase()}
                  </span>
                </div>

                {/* Live Checked-In Banner directly inside pass */}
                {isCheckedIn && (
                  <div className="mt-1.5 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>CHECKED IN AT GATE · {checkedInTimeLabel}</span>
                  </div>
                )}

                {/* HERO QR Code Centerpiece */}
                <div className="my-1.5 p-1.5 bg-neutral-50 rounded-lg border border-neutral-200 inline-block">
                  <div className="p-0.5 bg-white rounded shadow-2xs">
                    {qrToken ? (
                      <StyledQrCode
                        data={qrToken}
                        size={132}
                        downloadName={`ticket-${ticketCode}`}
                      />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={qrDataUrl}
                        alt={`QR Ticket ${ticketCode}`}
                        width={124}
                        height={124}
                        className="block mx-auto rounded"
                      />
                    )}
                  </div>

                  <div className="mt-1 text-[11px] font-bold tracking-wide text-neutral-900 tabular-nums">
                    {ticketCode}
                  </div>
                </div>

                {/* Compact 1-Row Attendee Meta */}
                <div className="pt-1 border-t border-neutral-200 flex items-center justify-between text-left text-[10px] px-1">
                  <div>
                    <span className="text-[8px] uppercase font-bold text-neutral-400 block">Attendee</span>
                    <span className="font-semibold text-neutral-900 truncate block max-w-[160px]">{attendeeName}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] uppercase font-bold text-neutral-400 block">Gate Status</span>
                    {isCheckedIn ? (
                      <span className="font-bold text-emerald-600 inline-flex items-center gap-0.5">
                        <ShieldCheck className="h-3 w-3" />
                        <span>Checked In</span>
                      </span>
                    ) : (
                      <span className="font-bold text-emerald-600 inline-flex items-center gap-0.5">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        <span>Valid · Ready</span>
                      </span>
                    )}
                  </div>
                </div>
              </ReceiptPrinter.Paper>
            </ReceiptPrinter.Output>
          </ReceiptPrinter.Root>

          {/* Quick Action Buttons */}
          <div className="print-hide flex items-center justify-center gap-2 pt-0.5">
            <a
              href={qrDataUrl}
              download={`ticket-${ticketCode}.png`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--color-2-mood)] hover:bg-[var(--surface-subtle)] shadow-xs transition-all"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>Save QR</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C01E30] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#a01828] shadow-xs transition-all"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Pass</span>
            </button>

            <button
              type="button"
              onClick={runPrintAnimation}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-all"
              title="Replay print animation"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="print-hide text-center text-xs text-[var(--text-muted)]">
            {isCheckedIn
              ? `Entry verified at ${checkedInTimeLabel}. Enjoy the event.`
              : emailSentAt
              ? `Ticket sent to email on ${new Date(emailSentAt).toLocaleDateString('en-IN')}`
              : 'Present this QR at the entrance gate for live check-in.'}
          </p>
        </div>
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
    </div>
  );
}
