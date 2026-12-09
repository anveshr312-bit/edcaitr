import { PDFDocument } from 'pdf-lib';

export type CertificateFieldKey =
  | 'name'
  | 'category_label'
  | 'event_date'
  | 'certificate_code';

export interface CertificateFieldConfig {
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: 'left' | 'center' | 'right';
  enabled: boolean;
}

export type CertificateLayoutConfig = Record<
  CertificateFieldKey,
  CertificateFieldConfig
>;

export interface CertificateTemplateRecord {
  id?: string;
  event_id: string;
  template_url: string;
  canvas_width: number;
  canvas_height: number;
  layout_config: CertificateLayoutConfig;
}

export interface IssuedCertificateItem {
  id: string;
  event_id: string;
  user_id: string;
  certificate_code: string;
  title: string;
  recipient_name: string;
  category_label: string;
  issued_at: string;
  event_title: string;
  event_slug: string | null;
  event_date: string | null;
  template: CertificateTemplateRecord | null;
}

export const DEFAULT_CERTIFICATE_LAYOUT: CertificateLayoutConfig = {
  name: {
    x: 50,
    y: 48,
    fontSize: 112,
    fontFamily: 'Georgia, serif',
    color: '#111318',
    align: 'center',
    enabled: true,
  },
  category_label: {
    x: 50,
    y: 58,
    fontSize: 44,
    fontFamily: 'DM Sans, sans-serif',
    color: '#C01E30',
    align: 'center',
    enabled: true,
  },
  event_date: {
    x: 50,
    y: 68,
    fontSize: 34,
    fontFamily: 'DM Sans, sans-serif',
    color: '#343435',
    align: 'center',
    enabled: true,
  },
  certificate_code: {
    x: 50,
    y: 88,
    fontSize: 26,
    fontFamily: 'IBM Plex Mono, monospace',
    color: '#55565a',
    align: 'center',
    enabled: true,
  },
};

const DEFAULT_WIDTH = 3000;
const DEFAULT_HEIGHT = 2121;
const IMAGE_LOAD_TIMEOUT_MS = 12000;

function formatCertificateDate(item: IssuedCertificateItem): string {
  const raw = item.event_date || item.issued_at;
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function resolveTemplateUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:|\/)/i.test(trimmed)) return trimmed;
  const endpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT?.replace(
    /\/+$/,
    ''
  );
  if (!endpoint || endpoint.includes('your_imagekit_id')) return trimmed;
  return `${endpoint}/${trimmed.replace(/^\/+/, '')}`;
}

function loadCorsImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      reject(new Error('Certificate template image load timed out'));
    }, IMAGE_LOAD_TIMEOUT_MS);

    img.onload = () => {
      window.clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error('Loaded template image has zero dimensions'));
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Failed to load certificate template image'));
    };

    img.src = url;
  });
}

function drawFallbackBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: IssuedCertificateItem
) {
  const scale = width / DEFAULT_WIDTH;

  // Clean studio alabaster background
  ctx.fillStyle = '#FAFAFC';
  ctx.fillRect(0, 0, width, height);

  // Subtle top crimson bar
  ctx.fillStyle = '#C01E30';
  ctx.fillRect(0, 0, width, Math.round(28 * scale));

  // Outer obsidian frame
  const outerInset = Math.round(78 * scale);
  ctx.strokeStyle = '#111318';
  ctx.lineWidth = Math.max(2, Math.round(5 * scale));
  ctx.strokeRect(
    outerInset,
    outerInset,
    width - outerInset * 2,
    height - outerInset * 2
  );

  // Inner crimson hairline frame
  const innerInset = Math.round(108 * scale);
  ctx.strokeStyle = 'rgba(192, 30, 48, 0.45)';
  ctx.lineWidth = Math.max(1, Math.round(2.5 * scale));
  ctx.strokeRect(
    innerInset,
    innerInset,
    width - innerInset * 2,
    height - innerInset * 2
  );

  // Corner accents
  const cornerLen = Math.round(90 * scale);
  ctx.strokeStyle = '#C01E30';
  ctx.lineWidth = Math.max(2, Math.round(8 * scale));
  const corners: Array<[number, number, number, number]> = [
    [outerInset, outerInset, 1, 1],
    [width - outerInset, outerInset, -1, 1],
    [outerInset, height - outerInset, 1, -1],
    [width - outerInset, height - outerInset, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  }

  // Institutional header (top 14% - 36% so center 40% - 75% stays open for overlays)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#C01E30';
  ctx.font = `700 ${Math.round(32 * scale)}px DM Sans, sans-serif`;
  ctx.fillText(
    'ENTREPRENEURSHIP DEVELOPMENT CELL · ACROPOLIS INDORE',
    width / 2,
    height * 0.165
  );

  ctx.fillStyle = '#111318';
  ctx.font = `700 ${Math.round(94 * scale)}px Georgia, serif`;
  ctx.fillText('CERTIFICATE', width / 2, height * 0.235);

  const subtitle = (item.title || 'OF PARTICIPATION').toUpperCase();
  ctx.fillStyle = '#55565a';
  ctx.font = `600 ${Math.round(34 * scale)}px DM Sans, sans-serif`;
  ctx.fillText(subtitle, width / 2, height * 0.292);

  // Event title banner
  if (item.event_title) {
    ctx.fillStyle = '#111318';
    ctx.font = `600 ${Math.round(42 * scale)}px DM Sans, sans-serif`;
    ctx.fillText(item.event_title, width / 2, height * 0.355, width * 0.78);
  }

  // Divider accent above name
  ctx.strokeStyle = 'rgba(192, 30, 48, 0.35)';
  ctx.lineWidth = Math.max(1, Math.round(3 * scale));
  ctx.beginPath();
  ctx.moveTo(width * 0.36, height * 0.395);
  ctx.lineTo(width * 0.64, height * 0.395);
  ctx.stroke();

  // Signature lines at bottom (78% - 83%)
  ctx.strokeStyle = 'rgba(17, 19, 24, 0.35)';
  ctx.lineWidth = Math.max(1, Math.round(2 * scale));
  const sigY = height * 0.79;
  const sigHalf = width * 0.11;
  for (const centerX of [width * 0.28, width * 0.72]) {
    ctx.beginPath();
    ctx.moveTo(centerX - sigHalf, sigY);
    ctx.lineTo(centerX + sigHalf, sigY);
    ctx.stroke();
  }

  ctx.fillStyle = '#55565a';
  ctx.font = `600 ${Math.round(26 * scale)}px DM Sans, sans-serif`;
  ctx.fillText('FACULTY ADVISOR · EDC AITR', width * 0.28, height * 0.822);
  ctx.fillText('PRESIDENT · EDC ACROPOLIS', width * 0.72, height * 0.822);
}

function getFieldValue(
  key: CertificateFieldKey,
  item: IssuedCertificateItem
): string {
  switch (key) {
    case 'name':
      return (item.recipient_name || 'Participant').trim();
    case 'category_label':
      return (item.category_label || item.title || '').trim();
    case 'event_date':
      return formatCertificateDate(item);
    case 'certificate_code':
      return (item.certificate_code || '').trim();
  }
}

function drawOverlayFields(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: IssuedCertificateItem,
  layout: CertificateLayoutConfig
) {
  const scale = width / DEFAULT_WIDTH;
  const keys: CertificateFieldKey[] = [
    'name',
    'category_label',
    'event_date',
    'certificate_code',
  ];

  for (const key of keys) {
    const cfg = layout[key] ?? DEFAULT_CERTIFICATE_LAYOUT[key];
    if (!cfg || !cfg.enabled) continue;

    const value = getFieldValue(key, item);
    if (!value) continue;

    const pxX = (cfg.x / 100) * width;
    const pxY = (cfg.y / 100) * height;
    const baseFontSize = Math.max(10, Math.round(cfg.fontSize * scale));
    const fontWeight =
      key === 'name' ? '700' : key === 'category_label' ? '600' : '500';
    const fontFamily = cfg.fontFamily || 'DM Sans, sans-serif';

    ctx.textAlign = cfg.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.color || '#111318';

    // Determine available horizontal budget so long names scale smoothly without clipping
    const margin = width * 0.06;
    let maxWidth = width - margin * 2;
    if (cfg.align === 'left') {
      maxWidth = Math.max(width * 0.2, width - pxX - margin);
    } else if (cfg.align === 'right') {
      maxWidth = Math.max(width * 0.2, pxX - margin);
    } else {
      maxWidth = Math.max(
        width * 0.2,
        Math.min(pxX - margin, width - pxX - margin) * 2
      );
    }

    let fontSize = baseFontSize;
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const measured = ctx.measureText(value).width;
    if (measured > maxWidth && measured > 0) {
      fontSize = Math.max(10, Math.floor(fontSize * (maxWidth / measured)));
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    }

    ctx.fillText(value, pxX, pxY, maxWidth);
  }
}

export interface RenderCertificateOptions {
  canvas?: HTMLCanvasElement;
  forceFallbackBackground?: boolean;
}

/**
 * Renders an issued certificate onto an HTML5 canvas using its Canva template
 * (or a high-resolution EDC Acropolis fallback background if no template is
 * present or CORS/network loading fails) and overlays all enabled fields.
 */
export async function renderCertificateToCanvas(
  item: IssuedCertificateItem,
  options?: RenderCertificateOptions
): Promise<HTMLCanvasElement> {
  const template = item.template;
  const width =
    template && template.canvas_width > 0 ? template.canvas_width : DEFAULT_WIDTH;
  const height =
    template && template.canvas_height > 0
      ? template.canvas_height
      : DEFAULT_HEIGHT;

  const canvas = options?.canvas ?? document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  let drewTemplate = false;
  if (!options?.forceFallbackBackground && template?.template_url) {
    const resolvedUrl = resolveTemplateUrl(template.template_url);
    if (resolvedUrl) {
      try {
        const img = await loadCorsImage(resolvedUrl);
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        drewTemplate = true;
      } catch {
        drewTemplate = false;
      }
    }
  }

  if (!drewTemplate) {
    drawFallbackBackground(ctx, width, height, item);
  }

  const layout: CertificateLayoutConfig =
    drewTemplate && template?.layout_config
      ? { ...DEFAULT_CERTIFICATE_LAYOUT, ...template.layout_config }
      : template?.layout_config
        ? { ...DEFAULT_CERTIFICATE_LAYOUT, ...template.layout_config }
        : DEFAULT_CERTIFICATE_LAYOUT;

  drawOverlayFields(ctx, width, height, item, layout);
  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas PNG export returned null'));
        }
      }, 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}

async function renderUntaintedPngBlob(
  item: IssuedCertificateItem
): Promise<{ blob: Blob; width: number; height: number }> {
  const canvas = await renderCertificateToCanvas(item);
  try {
    const blob = await canvasToPngBlob(canvas);
    return { blob, width: canvas.width, height: canvas.height };
  } catch {
    // Re-render with fallback background if external image tainted the canvas
    const fallbackCanvas = await renderCertificateToCanvas(item, {
      forceFallbackBackground: true,
    });
    const blob = await canvasToPngBlob(fallbackCanvas);
    return {
      blob,
      width: fallbackCanvas.width,
      height: fallbackCanvas.height,
    };
  }
}

function buildSafeFilename(
  item: IssuedCertificateItem,
  ext: 'png' | 'pdf',
  customFilename?: string
): string {
  if (customFilename && customFilename.trim()) {
    const clean = customFilename.trim();
    return clean.toLowerCase().endsWith(`.${ext}`) ? clean : `${clean}.${ext}`;
  }
  const base = (item.event_slug || item.event_title || 'edc-certificate')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const code = (item.certificate_code || 'cert')
    .replace(/[^a-zA-Z0-9_-]+/g, '');
  return `${base || 'edc-certificate'}-${code}.${ext}`;
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports the rendered certificate as a high-resolution PNG file.
 */
export async function downloadCertificatePng(
  item: IssuedCertificateItem,
  filename?: string
): Promise<void> {
  const { blob } = await renderUntaintedPngBlob(item);
  triggerBrowserDownload(blob, buildSafeFilename(item, 'png', filename));
}

/**
 * Exports the rendered certificate as a print-ready PDF matching the template aspect ratio.
 */
export async function downloadCertificatePdf(
  item: IssuedCertificateItem,
  filename?: string
): Promise<void> {
  const { blob, width, height } = await renderUntaintedPngBlob(item);
  const pngBytes = new Uint8Array(await blob.arrayBuffer());

  const pdfDoc = await PDFDocument.create();
  const pngImage = await pdfDoc.embedPng(pngBytes);

  const pageWidth = width >= height ? 842 : 595;
  const pageHeight = pageWidth * (height / width);

  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  page.drawImage(pngImage, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  const pdfBytes = await pdfDoc.save();
  const pdfBlob = new Blob([new Uint8Array(pdfBytes)], {
    type: 'application/pdf',
  });
  triggerBrowserDownload(pdfBlob, buildSafeFilename(item, 'pdf', filename));
}
