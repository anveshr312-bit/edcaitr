'use client';

import { useEffect, useState } from 'react';
import { ReceiptPrinter, type ReceiptPrinterStage } from '../../../../components/ReceiptPrinter';
import { CheckCircle2, Download, Printer, RefreshCw } from 'lucide-react';

interface Props {
  eventTitle: string;
  eventVenue: string | null;
  eventStartsAt: string | null;
  attendeeName: string;
  category: string;
  ticketCode: string;
  qrDataUrl: string;
  emailSentAt: string | null;
}

export default function TicketPrinterClient({
  eventTitle,
  eventVenue,
  eventStartsAt,
  attendeeName,
  category,
  ticketCode,
  qrDataUrl,
  emailSentAt,
}: Props) {
  // Start ready immediately on mobile so attendees never have to wait at the gate
  const [stage, setStage] = useState<ReceiptPrinterStage>('complete');

  function runPrintAnimation() {
    setStage('processing');
    setTimeout(() => setStage('printing'), 150);
    setTimeout(() => setStage('complete'), 600);
  }

  const eventDate = eventStartsAt ? new Date(eventStartsAt) : null;
  const dateFormatted = eventDate
    ? eventDate.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : 'Date TBA';

  const timeFormatted = eventDate
    ? eventDate.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="w-full max-w-[360px] mx-auto space-y-2">
      <ReceiptPrinter.Root stage={stage} feedMotion="smooth" animate={true}>
        {/* Sleek, ultra-thin Dispenser Slot */}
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
              <span className="text-[9px] font-bold tracking-wider text-neutral-400 uppercase">
                Digital Pass
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold text-[#c01e30]">
              #{ticketCode.slice(-6)}
            </span>
          </ReceiptPrinter.Header>
        </ReceiptPrinter.Machine>

        {/* Compact, Single-Screen Paper Ticket (Zero Scrolling Needed) */}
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

            {/* HERO QR Code Centerpiece */}
            <div className="my-1.5 p-1.5 bg-neutral-50 rounded-lg border border-neutral-200 inline-block">
              <div className="p-0.5 bg-white rounded shadow-2xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR Ticket ${ticketCode}`}
                  width={116}
                  height={116}
                  className="block mx-auto rounded"
                />
              </div>

              {/* Monospace Ticket Code */}
              <div className="mt-1 font-mono text-[11px] font-bold tracking-wider text-neutral-900">
                {ticketCode}
              </div>
            </div>

            {/* Compact 1-Row Attendee Meta */}
            <div className="pt-1 border-t border-neutral-200 flex items-center justify-between text-left text-[10px] px-1">
              <div>
                <span className="text-[8px] uppercase font-bold text-neutral-400 block">Attendee</span>
                <span className="font-semibold text-neutral-900 truncate block max-w-[170px]">{attendeeName}</span>
              </div>
              <div className="text-right">
                <span className="text-[8px] uppercase font-bold text-neutral-400 block">Gate Status</span>
                <span className="font-bold text-emerald-600 inline-flex items-center gap-0.5">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  <span>Valid</span>
                </span>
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

      <p className="print-hide text-center text-[10px] text-[var(--text-muted)]">
        {emailSentAt
          ? `✓ Ticket sent to email on ${new Date(emailSentAt).toLocaleDateString('en-IN')}`
          : '✓ Present this QR at the entrance gate for check-in.'}
      </p>
    </div>
  );
}
