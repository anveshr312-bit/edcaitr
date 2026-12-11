'use client';

import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

interface StyledQrCodeProps {
  data: string;
  size?: number;
  downloadName?: string;
  showDownloadButtons?: boolean;
  className?: string;
}

export default function StyledQrCode({
  data,
  size = 220,
  downloadName = 'edc-qr',
  showDownloadButtons = false,
  className = '',
}: StyledQrCodeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const qrRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container || !data) return;

    (async () => {
      const { default: QRCodeStyling } = await import('qr-code-styling');
      if (!active || !containerRef.current) return;

      const options = {
        width: size,
        height: size,
        type: 'svg' as const,
        data,
        image: '/assets/aistudio/EDC_LOGO_Black_3c7b80f2.png',
        qrOptions: {
          errorCorrectionLevel: 'H' as const,
        },
        imageOptions: {
          crossOrigin: 'anonymous' as const,
          margin: 4,
          imageSize: 0.28,
          hideBackgroundDots: true,
        },
        dotsOptions: {
          type: 'rounded' as const,
          color: '#141518',
        },
        cornersSquareOptions: {
          type: 'extra-rounded' as const,
          color: '#C51E2E',
        },
        cornersDotOptions: {
          type: 'dot' as const,
          color: '#C51E2E',
        },
        backgroundOptions: {
          color: '#FFFFFF',
        },
      };

      container.innerHTML = '';
      const instance = new QRCodeStyling(options);
      qrRef.current = instance;
      instance.append(container);
      setReady(true);
    })();

    return () => {
      active = false;
    };
  }, [data, size]);

  const handleDownload = async (extension: 'png' | 'svg') => {
    if (!qrRef.current) return;
    await qrRef.current.download({
      name: downloadName || 'edc-qr',
      extension,
    });
  };

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 ${className}`}>
      <div
        className="inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-xs border border-black/[0.06]"
        style={{ minWidth: size + 16, minHeight: size + 16 }}
      >
        <div
          ref={containerRef}
          className={`flex items-center justify-center transition-opacity duration-150 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {showDownloadButtons && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={!ready}
            onClick={() => void handleDownload('png')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[#C51E2E]" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => void handleDownload('svg')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[#C51E2E]" />
            <span>Download SVG</span>
          </button>
        </div>
      )}
    </div>
  );
}
