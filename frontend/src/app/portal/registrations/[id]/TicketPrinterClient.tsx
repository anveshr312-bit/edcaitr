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
    <div className="w-full max-w-[380px] mx-auto space-y-3">
      <ReceiptPrinter.Root stage={stage} feedMotion="smooth" animate={true}>
        {/* Sleek, ultra-compact Machine Dispenser Head */}
        <ReceiptPrinter.Machine className="!p-2 !rounded-t-xl">
          <ReceiptPrinter.Header className="!mb-1">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/edc-logo-dark.webp"
                alt="EDC Logo"
                width={48}
                height={16}
                decoding="async"
                className="h-3.5 w-auto object-contain"
              />
              <span className="text-[10px] font-bold tracking-wider text-neutral-300 uppercase">
                Gate Pass
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold text-[#c01e30]">
              #{ticketCode.slice(-6)}
            </span>
          </ReceiptPrinter.Header>

          <ReceiptPrinter.Screen className="!py-1">
            <ReceiptPrinter.Status className="text-[11px]" />
          </ReceiptPrinter.Screen>
        </ReceiptPrinter.Machine>

        {/* Compact, Single-Screen Paper Ticket */}
        <ReceiptPrinter.Output>
          <ReceiptPrinter.Paper className="!px-3.5 !pt-3 !pb-4 text-center">
            {/* Top Bar: Logo + Admission Badge */}
            <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/edc-logo-light.png"
                alt="EDC AITR"
                className="h-5 w-auto object-contain"
              />
              <span className="inline-block bg-neutral-900 text-white text-[9px] font-bold tracking-widest px-2 py-0.5 rounded uppercase">
                ★ {category.toUpperCase()} PASS ★
              </span>
            </div>

            {/* Event Name */}
            <div className="mt-2 mb-1.5">
              <h2 className="text-sm font-bold text-neutral-900 leading-tight tracking-tight line-clamp-1">
                {eventTitle}
              </h2>
            </div>

            {/* HERO QR Code Centerpiece - Instant visibility for scanning */}
            <div className="my-1.5 p-2 bg-neutral-50 rounded-xl border border-neutral-200 inline-block shadow-inner">
              <div className="relative p-1 bg-white rounded-lg shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR Ticket ${ticketCode}`}
                  width={132}
                  height={132}
                  className="block mx-auto rounded"
                />
              </div>

              {/* Bold Monospace Ticket Code */}
              <div className="mt-1.5 font-mono text-xs font-bold tracking-wider text-neutral-900">
                {ticketCode}
              </div>

              <div className="mt-0.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-emerald-600">
                <CheckCircle2 className="h-3 w-3" />
                <span>Ready for Gate Scan</span>
              </div>
            </div>

            {/* Compact 2-Line Meta Details */}
            <div className="mt-1 pt-1.5 border-t border-neutral-200 grid grid-cols-2 gap-x-2 gap-y-0.5 text-left text-[11px]">
              <div>
                <span className="text-[9px] uppercase font-bold text-neutral-500 block">Attendee</span>
                <span className="font-semibold text-neutral-900 truncate block">{attendeeName}</span>
              </div>

              <div>
                <span className="text-[9px] uppercase font-bold text-neutral-500 block">Admit</span>
                <span className="font-semibold text-[#c01e30] block">01 Person</span>
              </div>

              <div className="col-span-2 pt-0.5 mt-0.5 border-t border-dashed border-neutral-200">
                <span className="text-[9px] uppercase font-bold text-neutral-500 block">Venue & Date</span>
                <span className="font-semibold text-neutral-800 text-[10px] truncate block">
                  {eventVenue || 'Campus Auditorium'} · {dateFormatted} {timeFormatted}
                </span>
              </div>
            </div>

            {/* 1-Line Minimal Disclaimer */}
            <p className="mt-2 text-[9px] text-neutral-400 leading-none">
              Non-transferable · Acropolis EDC · Valid with student ID
            </p>
          </ReceiptPrinter.Paper>
        </ReceiptPrinter.Output>
      </ReceiptPrinter.Root>

      {/* Quick Action Buttons */}
      <div className="print-hide flex items-center justify-center gap-2 pt-1">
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
