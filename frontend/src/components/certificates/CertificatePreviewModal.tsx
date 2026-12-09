'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Download,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import {
  downloadCertificatePdf,
  downloadCertificatePng,
  renderCertificateToCanvas,
  type IssuedCertificateItem,
} from '../../lib/certificates/renderCertificate';
import { SkeletonBox } from '../ui/Skeleton';

interface CertificatePreviewModalProps {
  certificate: IssuedCertificateItem | null;
  onClose: () => void;
}

export function CertificatePreviewModal({
  certificate,
  onClose,
}: CertificatePreviewModalProps) {
  const titleId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [downloadingType, setDownloadingType] = useState<'png' | 'pdf' | null>(
    null
  );

  useEffect(() => {
    if (!certificate) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [certificate, onClose]);

  useEffect(() => {
    if (!certificate || !canvasRef.current) return;

    let active = true;
    setRendering(true);
    setRenderError(null);

    renderCertificateToCanvas(certificate, { canvas: canvasRef.current })
      .catch((err) => {
        if (!active) return;
        setRenderError(
          err instanceof Error
            ? err.message
            : 'Unable to render certificate preview.'
        );
      })
      .finally(() => {
        if (active) setRendering(false);
      });

    return () => {
      active = false;
    };
  }, [certificate]);

  if (!certificate) return null;

  const formattedDate = (() => {
    const raw = certificate.event_date || certificate.issued_at;
    if (!raw) return 'Issued Credential';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return 'Issued Credential';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  })();

  const aspectRatio =
    certificate.template &&
    certificate.template.canvas_width > 0 &&
    certificate.template.canvas_height > 0
      ? `${certificate.template.canvas_width} / ${certificate.template.canvas_height}`
      : '3000 / 2121';

  const handleDownload = async (format: 'png' | 'pdf') => {
    if (downloadingType) return;
    setDownloadingType(format);
    try {
      if (format === 'png') {
        await downloadCertificatePng(certificate);
      } else {
        await downloadCertificatePdf(certificate);
      }
    } finally {
      setDownloadingType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="relative my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#C01E30]/25 bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87]">
                <Award className="h-3 w-3" />
                <span>{certificate.category_label || certificate.title}</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {certificate.certificate_code}
              </span>
            </div>
            <h2
              id={titleId}
              className="truncate text-sm font-bold text-[var(--color-2-mood)] sm:text-base m-0"
            >
              {certificate.event_title}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close certificate preview"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Canvas Preview Viewport */}
        <div className="bg-[var(--surface-subtle)]/50 p-3 sm:p-6">
          <div
            className="relative mx-auto w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[#FAFAFC] shadow-sm"
            style={{ aspectRatio }}
          >
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--surface-subtle)]/80 p-6">
                <SkeletonBox
                  width="100%"
                  height="100%"
                  borderRadius={12}
                  className="h-full w-full"
                />
              </div>
            )}

            {renderError ? (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center p-6 text-center">
                <Award className="h-8 w-8 text-[#C01E30]/70" />
                <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">
                  {renderError}
                </p>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                aria-label={`Certificate preview for ${certificate.recipient_name}`}
                className="block h-full w-full object-contain"
              />
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
            <span>
              Recipient:{' '}
              <strong className="font-semibold text-[var(--color-2-mood)]">
                {certificate.recipient_name}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>{formattedDate}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownload('png')}
              disabled={Boolean(downloadingType) || rendering}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloadingType === 'png' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownload('pdf')}
              disabled={Boolean(downloadingType) || rendering}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloadingType === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
