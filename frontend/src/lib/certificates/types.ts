export type CertificateFieldKey = 'name' | 'category_label' | 'event_date' | 'certificate_code';

export interface CertificateFieldConfig {
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: 'left' | 'center' | 'right';
  enabled: boolean;
}

export type CertificateLayoutConfig = Record<CertificateFieldKey, CertificateFieldConfig>;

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
  parent_event_id?: string | null;
  parent_event_title?: string | null;
  template: CertificateTemplateRecord | null;
}

export const DEFAULT_CERTIFICATE_LAYOUT: CertificateLayoutConfig = {
  name: {
    x: 50,
    y: 48,
    fontSize: 110,
    fontFamily: 'Georgia, serif',
    color: '#141518',
    align: 'center',
    enabled: true,
  },
  category_label: {
    x: 50,
    y: 58,
    fontSize: 52,
    fontFamily: 'sans-serif',
    color: '#C01E30',
    align: 'center',
    enabled: true,
  },
  event_date: {
    x: 25,
    y: 80,
    fontSize: 38,
    fontFamily: 'sans-serif',
    color: '#374151',
    align: 'center',
    enabled: true,
  },
  certificate_code: {
    x: 75,
    y: 80,
    fontSize: 34,
    fontFamily: 'monospace',
    color: '#4B5563',
    align: 'center',
    enabled: true,
  },
};

const FIELD_KEYS: CertificateFieldKey[] = [
  'name',
  'category_label',
  'event_date',
  'certificate_code',
];

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeCertificateLayout(raw: unknown): CertificateLayoutConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = {} as CertificateLayoutConfig;

  for (const key of FIELD_KEYS) {
    const def = DEFAULT_CERTIFICATE_LAYOUT[key];
    const entry = obj[key] && typeof obj[key] === 'object'
      ? (obj[key] as Record<string, unknown>)
      : {};

    const align = entry.align === 'left' || entry.align === 'right' || entry.align === 'center'
      ? entry.align
      : def.align;

    result[key] = {
      x: clamp(entry.x, 0, 100, def.x),
      y: clamp(entry.y, 0, 100, def.y),
      fontSize: clamp(entry.fontSize, 8, 400, def.fontSize),
      fontFamily:
        typeof entry.fontFamily === 'string' && entry.fontFamily.trim()
          ? entry.fontFamily.trim().slice(0, 80)
          : def.fontFamily,
      color:
        typeof entry.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(entry.color.trim())
          ? entry.color.trim()
          : def.color,
      align,
      enabled: typeof entry.enabled === 'boolean' ? entry.enabled : def.enabled,
    };
  }

  return result;
}
