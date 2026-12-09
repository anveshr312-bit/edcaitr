'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  downloadCertificatePdf,
  downloadCertificatePng,
} from '../../lib/certificates/renderCertificate';
import type { IssuedCertificateItem } from '../../lib/certificates/types';
import { CertificatePreviewModal } from '../certificates/CertificatePreviewModal';

interface PortalCertificatesClientProps {
  certificates: IssuedCertificateItem[];
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Issued';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Issued';
  return parsed.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

export function PortalCertificatesClient({
  certificates,
}: PortalCertificatesClientProps) {
  const [previewCert, setPreviewCert] = useState<IssuedCertificateItem | null>(
    null
  );
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const handleDownload = async (
    cert: IssuedCertificateItem,
    format: 'png' | 'pdf'
  ) => {
    const key = `${cert.id}:${format}`;
    if (downloadingKey) return;
    setDownloadingKey(key);
    try {
      if (format === 'png') {
        await downloadCertificatePng(cert);
      } else {
        await downloadCertificatePdf(cert);
      }
    } finally {
      setDownloadingKey(null);
    }
  };

  if (certificates.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="py-12 text-center">
          <Award className="mx-auto h-12 w-12 text-[var(--text-muted)] opacity-60" />
          <h3 className="mt-4 text-sm font-semibold text-[var(--color-2-mood)]">
            No certificates issued yet
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
            Certificates are automatically generated and linked to your account
            once your attendance or award is verified by event organizers.
          </p>
          <div className="mt-6">
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C01E30] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625]"
            >
              <span>Browse upcoming events</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-8 space-y-8">
        {(() => {
          const standaloneCerts: IssuedCertificateItem[] = [];
          const groupedCerts = new Map<string, IssuedCertificateItem[]>();
          for (const cert of certificates) {
            if (cert.parent_event_title) {
              const list = groupedCerts.get(cert.parent_event_title) ?? [];
              list.push(cert);
              groupedCerts.set(cert.parent_event_title, list);
            } else {
              standaloneCerts.push(cert);
            }
          }

          const renderCertCard = (cert: IssuedCertificateItem) => {
            const pngLoading = downloadingKey === `${cert.id}:png`;
            const pdfLoading = downloadingKey === `${cert.id}:pdf`;

            return (
              <article
                key={cert.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-5 sm:p-6 transition-all hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold text-[#C01E30] dark:text-[#E67C87] tabular-nums">
                      {cert.certificate_code}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Verified</span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87]">
                      {cert.category_label || cert.title}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-base font-bold text-[var(--color-2-mood)] leading-snug">
                    {cert.event_title}
                  </h2>

                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Recipient:{' '}
                    <strong className="font-semibold text-[var(--color-2-mood)]">
                      {cert.recipient_name}
                    </strong>
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        {cert.event_date
                          ? formatDate(cert.event_date)
                          : `Issued ${formatDate(cert.issued_at)}`}
                      </span>
                    </span>

                    {cert.event_slug && (
                      <Link
                        href={`/events/${cert.event_slug}`}
                        className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[#C01E30] transition-colors"
                      >
                        <span>Event recap</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-4">
                  <button
                    type="button"
                    onClick={() => setPreviewCert(cert)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:bg-[var(--surface-subtle)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(cert, 'png')}
                    disabled={Boolean(downloadingKey)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pngLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(cert, 'pdf')}
                    disabled={Boolean(downloadingKey)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#C01E30] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pdfLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    <span>PDF</span>
                  </button>
                </div>
              </article>
            );
          };

          return (
            <>
              {Array.from(groupedCerts.entries()).map(([parentTitle, group]) => (
                <div key={parentTitle} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-2">
                    <span className="h-3.5 w-1 rounded-full bg-[#C01E30]" aria-hidden="true" />
                    <h2 className="text-sm font-bold tracking-tight text-[var(--color-2-mood)]">
                      {parentTitle}
                    </h2>
                    <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                      {group.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {group.map(renderCertCard)}
                  </div>
                </div>
              ))}

              {standaloneCerts.length > 0 && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {standaloneCerts.map(renderCertCard)}
                </div>
              )}
            </>
          );
        })()}
      </div>

      <CertificatePreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </>
  );
}
