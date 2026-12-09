'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';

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

export type CertificateLayoutConfig = Record<CertificateFieldKey, CertificateFieldConfig>;

export interface CertificateTemplateRecord {
  id?: string;
  event_id: string;
  template_url: string;
  canvas_width: number;
  canvas_height: number;
  layout_config: CertificateLayoutConfig;
}

export interface CertificateQueueCounts {
  sent: number;
  pending: number;
  failed: number;
}

export interface CertificateRosterRow {
  registrationId: string;
  userId: string;
  email: string;
  profileName: string;
  status: string;
  checkedInAt: string | null;
  existingCert: {
    certificateCode: string;
    recipientName: string | null;
    categoryLabel: string;
    issuedAt: string;
  } | null;
}

interface EventSummary {
  id: string;
  title: string;
  slug: string | null;
  startsAt: string | null;
  status: string;
}

type AudienceMode = 'all' | 'attended' | 'custom';

const DEFAULT_CANVAS_WIDTH = 3000;
const DEFAULT_CANVAS_HEIGHT = 2121;

const DEFAULT_LAYOUT: CertificateLayoutConfig = {
  name: {
    x: 50,
    y: 48,
    fontSize: 112,
    fontFamily: 'Georgia, serif',
    color: '#1E1D1B',
    align: 'center',
    enabled: true,
  },
  category_label: {
    x: 50,
    y: 58,
    fontSize: 52,
    fontFamily: 'sans-serif',
    color: '#C51E2E',
    align: 'center',
    enabled: true,
  },
  event_date: {
    x: 28,
    y: 78,
    fontSize: 38,
    fontFamily: 'sans-serif',
    color: '#4E4B45',
    align: 'center',
    enabled: true,
  },
  certificate_code: {
    x: 72,
    y: 78,
    fontSize: 32,
    fontFamily: 'monospace',
    color: '#6E6B64',
    align: 'center',
    enabled: true,
  },
};

const FIELD_META: Array<{ key: CertificateFieldKey; label: string; shortLabel: string }> = [
  { key: 'name', label: 'Participant Name', shortLabel: 'Name' },
  { key: 'category_label', label: 'Category Label', shortLabel: 'Category' },
  { key: 'event_date', label: 'Event Date', shortLabel: 'Date' },
  { key: 'certificate_code', label: 'Certificate Code', shortLabel: 'Code' },
];

const FONT_FAMILIES = [
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Clean Sans', value: 'sans-serif' },
  { label: 'Classic Serif', value: 'serif' },
  { label: 'Monospace', value: 'monospace' },
  { label: 'Times New Roman', value: "'Times New Roman', serif" },
];

function mergeLayoutConfig(
  incoming?: Partial<CertificateLayoutConfig> | null
): CertificateLayoutConfig {
  return {
    name: { ...DEFAULT_LAYOUT.name, ...(incoming?.name ?? {}) },
    category_label: { ...DEFAULT_LAYOUT.category_label, ...(incoming?.category_label ?? {}) },
    event_date: { ...DEFAULT_LAYOUT.event_date, ...(incoming?.event_date ?? {}) },
    certificate_code: { ...DEFAULT_LAYOUT.certificate_code, ...(incoming?.certificate_code ?? {}) },
  };
}

function formatEventDate(iso?: string | null): string {
  if (!iso) return 'EDC Acropolis · 2026';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'EDC Acropolis · 2026';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function readNaturalImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image dimensions.'));
    };
    img.src = objectUrl;
  });
}

function drawFallbackCertificateBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  eventTitle: string
) {
  ctx.fillStyle = '#FCFBF8';
  ctx.fillRect(0, 0, width, height);

  const outerPad = Math.round(width * 0.032);
  ctx.strokeStyle = '#C51E2E';
  ctx.lineWidth = Math.max(4, Math.round(width * 0.004));
  ctx.strokeRect(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2);

  const innerPad = Math.round(width * 0.044);
  ctx.strokeStyle = '#D8D3C8';
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0015));
  ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);

  ctx.fillStyle = '#C51E2E';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(width * 0.015)}px sans-serif`;
  ctx.fillText('EDC ACROPOLIS · OFFICIAL CREDENTIAL', width / 2, height * 0.16);

  ctx.fillStyle = '#202020';
  ctx.font = `700 ${Math.round(width * 0.032)}px Georgia, serif`;
  ctx.fillText('Certificate of Achievement', width / 2, height * 0.25);

  ctx.fillStyle = '#6B6861';
  ctx.font = `400 ${Math.round(width * 0.014)}px sans-serif`;
  ctx.fillText(`Awarded for ${eventTitle}`, width / 2, height * 0.34);
}

async function renderPreviewCanvas(
  canvas: HTMLCanvasElement,
  params: {
    templateUrl: string;
    canvasWidth: number;
    canvasHeight: number;
    layout: CertificateLayoutConfig;
    eventTitle: string;
    values: Record<CertificateFieldKey, string>;
  }
) {
  const { templateUrl, canvasWidth, canvasHeight, layout, eventTitle, values } = params;
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let drewImage = false;
  if (templateUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load error'));
        el.src = templateUrl;
      });
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }

  if (!drewImage) {
    drawFallbackCertificateBackground(ctx, canvasWidth, canvasHeight, eventTitle);
  }

  const scale = canvasWidth / DEFAULT_CANVAS_WIDTH;
  for (const key of ['name', 'category_label', 'event_date', 'certificate_code'] as const) {
    const cfg = layout[key];
    if (!cfg.enabled) continue;
    const text = values[key];
    if (!text) continue;

    const pxFontSize = Math.max(10, Math.round(cfg.fontSize * scale));
    const weight = key === 'name' ? '700' : key === 'category_label' ? '600' : '500';
    ctx.font = `${weight} ${pxFontSize}px ${cfg.fontFamily}`;
    ctx.fillStyle = cfg.color;
    ctx.textAlign = cfg.align;
    ctx.textBaseline = 'middle';

    const drawX = (cfg.x / 100) * canvasWidth;
    const drawY = (cfg.y / 100) * canvasHeight;
    ctx.fillText(text, drawX, drawY);
  }
}

export default function EventCertificatesClient({
  event,
  canManage,
  initialTemplate,
  initialQueueCounts,
  roster,
}: {
  event: EventSummary;
  canManage: boolean;
  initialTemplate: CertificateTemplateRecord | null;
  initialQueueCounts: CertificateQueueCounts;
  roster: CertificateRosterRow[];
}) {
  const router = useRouter();

  // Template & visual layout state
  const [templateId, setTemplateId] = useState<string | undefined>(initialTemplate?.id);
  const [templateUrl, setTemplateUrl] = useState<string>(initialTemplate?.template_url ?? '');
  const [canvasWidth, setCanvasWidth] = useState<number>(
    initialTemplate?.canvas_width || DEFAULT_CANVAS_WIDTH
  );
  const [canvasHeight, setCanvasHeight] = useState<number>(
    initialTemplate?.canvas_height || DEFAULT_CANVAS_HEIGHT
  );
  const [layout, setLayout] = useState<CertificateLayoutConfig>(() =>
    mergeLayoutConfig(initialTemplate?.layout_config)
  );
  const [activeField, setActiveField] = useState<CertificateFieldKey>('name');
  const [useLongSampleName, setUseLongSampleName] = useState(false);

  // Stage sizing & drag state
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(720);
  const [draggingKey, setDraggingKey] = useState<CertificateFieldKey | null>(null);

  // Upload & save status
  const [uploading, setUploading] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateNote, setTemplateNote] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Queue counts & retry
  const [queueCounts, setQueueCounts] = useState<CertificateQueueCounts>(initialQueueCounts);
  const [refreshingQueue, setRefreshingQueue] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);

  // Audience & roster state
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('attended');
  const [categoryLabel, setCategoryLabel] = useState<string>('Participant');
  const [searchQuery, setSearchQuery] = useState('');
  const [nameOverrides, setNameOverrides] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const r of roster) {
      initial[r.userId] = r.existingCert?.recipientName || r.profileName;
    }
    return initial;
  });
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const r of roster) {
      if (r.checkedInAt && r.status !== 'cancelled') {
        initial.add(r.userId);
      }
    }
    return initial;
  });
  const [issuing, setIssuing] = useState(false);
  const [issueFeedback, setIssueFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Single-row Canvas Preview Modal
  const [previewRow, setPreviewRow] = useState<CertificateRosterRow | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const formattedEventDate = useMemo(() => formatEventDate(event.startsAt), [event.startsAt]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => setStageWidth(el.clientWidth || 720);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [templateUrl]);

  useEffect(() => {
    if (!previewRow || !modalCanvasRef.current) return;
    const editedName =
      (nameOverrides[previewRow.userId] ?? previewRow.profileName).trim() || previewRow.profileName;
    void renderPreviewCanvas(modalCanvasRef.current, {
      templateUrl,
      canvasWidth,
      canvasHeight,
      layout,
      eventTitle: event.title,
      values: {
        name: editedName,
        category_label: categoryLabel.trim() || 'Participant',
        event_date: formattedEventDate,
        certificate_code: previewRow.existingCert?.certificateCode || 'EDC-PREVIEW-001',
      },
    });
  }, [
    previewRow,
    templateUrl,
    canvasWidth,
    canvasHeight,
    layout,
    event.title,
    nameOverrides,
    categoryLabel,
    formattedEventDate,
  ]);

  useEffect(() => {
    if (!previewRow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewRow(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewRow]);

  const persistTemplate = useCallback(
    async (nextUrl: string, nextW: number, nextH: number, nextLayout: CertificateLayoutConfig) => {
      if (!nextUrl.trim()) {
        setTemplateNote({ type: 'error', text: 'Upload a Canva PNG template before saving.' });
        return;
      }
      setSavingTemplate(true);
      setTemplateNote(null);
      try {
        const res = await fetch(`/api/events/${event.id}/certificate-template`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            template_url: nextUrl.trim(),
            canvas_width: nextW,
            canvas_height: nextH,
            layout_config: nextLayout,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? 'Failed to save certificate template.');
        }
        if (data.template?.id) setTemplateId(String(data.template.id));
        setTemplateNote({ type: 'success', text: 'Canva template & placement layout saved.' });
      } catch (err) {
        setTemplateNote({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to save template.',
        });
      } finally {
        setSavingTemplate(false);
      }
    },
    [event.id]
  );

  async function handleTemplateUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setTemplateNote({ type: 'error', text: 'Please upload a valid PNG or image file.' });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setTemplateNote({ type: 'error', text: 'Template PNG exceeds 15 MB limit.' });
      return;
    }

    setUploading(true);
    setTemplateNote({ type: 'info', text: 'Reading dimensions and uploading template PNG…' });

    try {
      const dims = await readNaturalImageSize(file);
      setCanvasWidth(dims.width);
      setCanvasHeight(dims.height);

      const signRes = await fetch('/api/media/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: 'certificates' }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        throw new Error(signData.error ?? 'Could not sign upload request.');
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      formData.append('publicKey', signData.publicKey);
      formData.append('signature', signData.signature);
      formData.append('expire', String(signData.expire));
      formData.append('token', signData.token);
      formData.append('folder', signData.folder);

      const uploadRes = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
        method: 'POST',
        body: formData,
      });
      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || (!uploaded.url && !uploaded.filePath)) {
        throw new Error(uploaded.message ?? 'ImageKit upload failed.');
      }

      const endpoint = String(signData.urlEndpoint ?? '').replace(/\/+$/, '');
      const pathPart = String(uploaded.filePath ?? '').replace(/^\/+/, '');
      const fullUrl = String(uploaded.url || `${endpoint}/${pathPart}`);

      setTemplateUrl(fullUrl);
      await persistTemplate(fullUrl, dims.width, dims.height, layout);
    } catch (err) {
      setTemplateNote({
        type: 'error',
        text: err instanceof Error ? err.message : 'Template upload failed.',
      });
    } finally {
      setUploading(false);
    }
  }

  function updateField(key: CertificateFieldKey, patch: Partial<CertificateFieldConfig>) {
    setLayout((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }

  function moveFieldToPointer(key: CertificateFieldKey, clientX: number, clientY: number) {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
    updateField(key, {
      x: Math.round(xPct * 10) / 10,
      y: Math.round(yPct * 10) / 10,
    });
  }

  function handleStagePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!canManage) return;
    if ((e.target as HTMLElement).dataset.fieldHandle) return;
    moveFieldToPointer(activeField, e.clientX, e.clientY);
  }

  function handleFieldPointerDown(
    key: CertificateFieldKey,
    e: ReactPointerEvent<HTMLDivElement>
  ) {
    e.stopPropagation();
    setActiveField(key);
    if (!canManage) return;
    setDraggingKey(key);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleFieldPointerMove(
    key: CertificateFieldKey,
    e: ReactPointerEvent<HTMLDivElement>
  ) {
    if (draggingKey !== key) return;
    moveFieldToPointer(key, e.clientX, e.clientY);
  }

  function handleFieldPointerUp(
    key: CertificateFieldKey,
    e: ReactPointerEvent<HTMLDivElement>
  ) {
    if (draggingKey !== key) return;
    setDraggingKey(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  async function refreshQueueCounts() {
    setRefreshingQueue(true);
    try {
      const res = await fetch(`/api/events/${event.id}/certificates/issue`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.queueCounts) {
        setQueueCounts(data.queueCounts);
      }
    } finally {
      setRefreshingQueue(false);
    }
  }

  async function handleRetryFailed() {
    if (!canManage) return;
    setRetryingFailed(true);
    setIssueFeedback(null);
    try {
      const res = await fetch(`/api/events/${event.id}/certificates/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retryFailed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to retry email queue.');
      if (data.queueCounts) setQueueCounts(data.queueCounts);
      setIssueFeedback({
        type: 'success',
        text: `Retried failed emails: ${data.emailedNow ?? 0} sent now, ${data.queuedForTomorrow ?? 0} queued for tomorrow, ${data.failedCount ?? 0} failed.`,
      });
    } catch (err) {
      setIssueFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Retry failed.',
      });
    } finally {
      setRetryingFailed(false);
    }
  }

  function switchAudienceMode(mode: AudienceMode) {
    setAudienceMode(mode);
    if (mode === 'all') {
      setSelectedUserIds(
        new Set(roster.filter((r) => r.status !== 'cancelled').map((r) => r.userId))
      );
      if (!categoryLabel.trim() || categoryLabel === 'Top 10 Participants') {
        setCategoryLabel('Participant');
      }
    } else if (mode === 'attended') {
      setSelectedUserIds(
        new Set(
          roster.filter((r) => Boolean(r.checkedInAt) && r.status !== 'cancelled').map((r) => r.userId)
        )
      );
      if (!categoryLabel.trim() || categoryLabel === 'Top 10 Participants') {
        setCategoryLabel('Participant');
      }
    } else {
      setSelectedUserIds(new Set());
      if (categoryLabel === 'Participant') {
        setCategoryLabel('Top 10 Participants');
      }
    }
  }

  const visibleRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((row) => {
      if (audienceMode === 'attended' && !row.checkedInAt) return false;
      if (!q) return true;
      const edited = (nameOverrides[row.userId] ?? row.profileName).toLowerCase();
      return (
        edited.includes(q) ||
        row.profileName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        (row.existingCert?.certificateCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [roster, audienceMode, searchQuery, nameOverrides]);

  const selectedCount = selectedUserIds.size;
  const allVisibleSelected =
    visibleRoster.length > 0 && visibleRoster.every((r) => selectedUserIds.has(r.userId));

  function toggleRow(userId: string) {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const r of visibleRoster) next.delete(r.userId);
      } else {
        for (const r of visibleRoster) next.add(r.userId);
      }
      return next;
    });
  }

  async function handleIssueAndSend() {
    if (!canManage || selectedCount === 0) return;
    setIssuing(true);
    setIssueFeedback(null);

    const recipients = roster
      .filter((r) => selectedUserIds.has(r.userId))
      .map((r) => ({
        registrationId: r.registrationId,
        userId: r.userId,
        email: r.email,
        recipientName: (nameOverrides[r.userId] ?? r.profileName).trim() || r.profileName,
      }));

    try {
      const res = await fetch(`/api/events/${event.id}/certificates/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          categoryLabel: categoryLabel.trim() || 'Participant',
          recipients,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Certificate issuance failed.');
      }
      if (data.queueCounts) {
        setQueueCounts(data.queueCounts);
      }
      const issuedCount = Number(data.issuedCount ?? 0);
      const emailedNow = Number(data.emailedNow ?? 0);
      const queuedForTomorrow = Number(data.queuedForTomorrow ?? 0);
      const failedCount = Number(data.failedCount ?? 0);

      setIssueFeedback({
        type: 'success',
        text: `Issued ${issuedCount} certificate(s) · ${emailedNow} emailed now · ${queuedForTomorrow} queued for tomorrow${failedCount > 0 ? ` · ${failedCount} failed` : ''}.`,
      });
      router.refresh();
    } catch (err) {
      setIssueFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not issue certificates.',
      });
    } finally {
      setIssuing(false);
    }
  }

  function downloadPreviewModalPng() {
    if (!modalCanvasRef.current || !previewRow) return;
    const dataUrl = modalCanvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const safeName = (nameOverrides[previewRow.userId] ?? previewRow.profileName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `certificate-${safeName || 'preview'}.png`;
    a.click();
  }

  const sampleValues: Record<CertificateFieldKey, string> = {
    name: useLongSampleName ? 'Aarav Raghuvanshi Sharma' : 'Ananya Verma',
    category_label: categoryLabel.trim() || 'Participant',
    event_date: formattedEventDate,
    certificate_code: 'EDC-2026-SAMPLE',
  };

  const activeCfg = layout[activeField];

  return (
    <div className="space-y-5">
      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-[18px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Read-only mode: only Event Leads, Advisors, or Directors can save Canva templates or issue certificates.
          </span>
        </div>
      )}

      {/* 1. Queue Status Banner */}
      <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-4 sm:p-5 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.1)] border border-black/[0.04] dark:border-white/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 sm:gap-8">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                <Mail className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-[22px] font-light leading-none tabular-nums text-emerald-700 dark:text-emerald-400">
                  {queueCounts.sent}
                </div>
                <div className="mt-1 text-[11px] text-[#777570] dark:text-[#A39E96]">Emails Sent</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400">
                <Clock className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-[22px] font-light leading-none tabular-nums text-amber-700 dark:text-amber-400">
                  {queueCounts.pending}
                </div>
                <div className="mt-1 text-[11px] text-[#777570] dark:text-[#A39E96]">
                  Pending for next daily batch
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C51E2E]/10 text-[#C51E2E]">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-[22px] font-light leading-none tabular-nums text-[#C51E2E]">
                  {queueCounts.failed}
                </div>
                <div className="mt-1 text-[11px] text-[#777570] dark:text-[#A39E96]">Failed</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshQueueCounts()}
              disabled={refreshingQueue}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#242321] px-3.5 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] hover:border-black/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingQueue ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {queueCounts.failed > 0 && canManage && (
              <button
                type="button"
                onClick={() => void handleRetryFailed()}
                disabled={retryingFailed}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {retryingFailed ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                <span>Retry Failed ({queueCounts.failed})</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Canva Template Uploader & 3. Visual Placement Editor */}
      <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="m-0 font-display text-[20px] font-medium tracking-[-0.02em] text-[#202020] dark:text-[#F4F3EF]">
              Canva Template &amp; Placement Studio
            </h2>
            <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
              Design in Canva with blank space for the Name &amp; Category → Download as PNG (Standard or Print PNG) → Upload here.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex items-center gap-2 rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-[#F4F3EF] dark:bg-[#242321] px-4 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] transition-colors ${
                canManage && !uploading
                  ? 'cursor-pointer hover:border-[#C51E2E]/50'
                  : 'opacity-50 cursor-not-allowed'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C51E2E]" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5 text-[#C51E2E]" />
              )}
              <span>{uploading ? 'Uploading PNG…' : templateUrl ? 'Replace Canva PNG' : 'Upload Canva PNG'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={!canManage || uploading}
                onChange={(e) => void handleTemplateUpload(e)}
                className="sr-only"
              />
            </label>

            {canManage && (
              <button
                type="button"
                disabled={savingTemplate || uploading || !templateUrl}
                onClick={() => void persistTemplate(templateUrl, canvasWidth, canvasHeight, layout)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-medium text-[#FCFBF8] dark:text-[#202020] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45"
              >
                {savingTemplate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Layout</span>
              </button>
            )}
          </div>
        </div>

        {templateNote && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              templateNote.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : templateNote.type === 'error'
                  ? 'bg-[#C51E2E]/10 text-[#C51E2E]'
                  : 'bg-[#F4F3EF] dark:bg-[#242321] text-[#55534E] dark:text-[#B5B0A8]'
            }`}
          >
            {templateNote.type === 'success' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            {templateNote.type === 'error' && <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
            <span>{templateNote.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)] items-start">
          {/* Interactive Preview Stage */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777570] dark:text-[#A39E96]">
              <span>
                Canvas: <strong className="text-[#202020] dark:text-[#F4F3EF] tabular-nums">{canvasWidth} × {canvasHeight} px</strong> · Drag markers or click anywhere on the template to place <strong className="text-[#C51E2E]">{FIELD_META.find((f) => f.key === activeField)?.label}</strong>
              </span>
              <button
                type="button"
                onClick={() => setUseLongSampleName((v) => !v)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  useLongSampleName
                    ? 'bg-[#C51E2E] text-white'
                    : 'bg-[#F4F3EF] dark:bg-[#242321] text-[#202020] dark:text-[#F4F3EF] border border-black/[0.08] dark:border-white/[0.1]'
                }`}
              >
                {useLongSampleName ? 'Sample: Aarav Raghuvanshi Sharma' : 'Test Long Name'}
              </button>
            </div>

            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
              className="relative w-full overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] shadow-inner select-none"
            >
              {templateUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={templateUrl}
                  alt="Canva certificate template"
                  crossOrigin="anonymous"
                  draggable={false}
                  className="h-full w-full object-fill pointer-events-none block"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
                  <div className="rounded-2xl border-2 border-dashed border-black/[0.12] dark:border-white/[0.14] px-6 py-8 max-w-md">
                    <UploadCloud className="mx-auto h-8 w-8 text-[#C51E2E] mb-2" />
                    <p className="m-0 text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                      No Canva PNG uploaded yet
                    </p>
                    <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                      Upload your blank Canva certificate PNG above, or test marker positions here — fallback EDC design is used if issued without a custom PNG.
                    </p>
                  </div>
                </div>
              )}

              {FIELD_META.map(({ key, shortLabel }) => {
                const cfg = layout[key];
                if (!cfg.enabled) return null;
                const isSelected = activeField === key;
                const previewFontPx = Math.max(8, cfg.fontSize * (stageWidth / DEFAULT_CANVAS_WIDTH));
                const translateX =
                  cfg.align === 'left' ? '0%' : cfg.align === 'right' ? '-100%' : '-50%';

                return (
                  <div
                    key={key}
                    data-field-handle={key}
                    onPointerDown={(e) => handleFieldPointerDown(key, e)}
                    onPointerMove={(e) => handleFieldPointerMove(key, e)}
                    onPointerUp={(e) => handleFieldPointerUp(key, e)}
                    onPointerCancel={(e) => handleFieldPointerUp(key, e)}
                    style={{
                      left: `${cfg.x}%`,
                      top: `${cfg.y}%`,
                      transform: `translate(${translateX}, -50%)`,
                      fontFamily: cfg.fontFamily,
                      fontSize: `${previewFontPx}px`,
                      color: cfg.color,
                      textAlign: cfg.align,
                      fontWeight: key === 'name' ? 700 : key === 'category_label' ? 600 : 500,
                      lineHeight: 1.15,
                    }}
                    className={`absolute whitespace-nowrap px-1.5 py-0.5 rounded transition-shadow ${
                      canManage ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#C51E2E] ring-offset-1 bg-[#FCFBF8]/35'
                        : 'hover:ring-1 hover:ring-black/30'
                    }`}
                  >
                    {isSelected && (
                      <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 rounded-full bg-[#C51E2E] px-2 py-0.5 font-sans text-[10px] font-semibold text-white shadow-sm">
                        {shortLabel}
                      </span>
                    )}
                    {sampleValues[key]}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact Field Controls */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#F4F3EF]/70 dark:bg-[#171614] p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {FIELD_META.map(({ key, shortLabel }) => {
                const isSelected = activeField === key;
                const enabled = layout[key].enabled;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveField(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                        : 'bg-[#FCFBF8] dark:bg-[#242321] text-[#777570] dark:text-[#A39E96] border border-black/[0.06] dark:border-white/[0.08]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        enabled ? 'bg-emerald-500' : 'bg-[#A39E96]/50'
                      }`}
                    />
                    <span>{shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
              <span className="text-xs font-semibold text-[#202020] dark:text-[#F4F3EF]">
                {FIELD_META.find((f) => f.key === activeField)?.label}
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-[#55534E] dark:text-[#B5B0A8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeCfg.enabled}
                  disabled={!canManage}
                  onChange={(e) => updateField(activeField, { enabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#C51E2E]"
                />
                <span>Show on certificate</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                <span>X Position (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  disabled={!canManage}
                  value={activeCfg.x}
                  onChange={(e) =>
                    updateField(activeField, {
                      x: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] tabular-nums"
                />
              </label>

              <label className="block space-y-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                <span>Y Position (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  disabled={!canManage}
                  value={activeCfg.y}
                  onChange={(e) =>
                    updateField(activeField, {
                      y: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] tabular-nums"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                <span>Font Size (at 3000px base)</span>
                <span className="tabular-nums text-[#202020] dark:text-[#F4F3EF]">{activeCfg.fontSize}px</span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={16}
                  max={220}
                  step={2}
                  disabled={!canManage}
                  value={activeCfg.fontSize}
                  onChange={(e) =>
                    updateField(activeField, { fontSize: Number(e.target.value) || 40 })
                  }
                  className="flex-1 accent-[#C51E2E]"
                />
                <input
                  type="number"
                  min={12}
                  max={300}
                  disabled={!canManage}
                  value={activeCfg.fontSize}
                  onChange={(e) =>
                    updateField(activeField, {
                      fontSize: Math.min(300, Math.max(12, Number(e.target.value) || 40)),
                    })
                  }
                  className="w-16 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-2 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                <span>Font Family</span>
                <select
                  disabled={!canManage}
                  value={activeCfg.fontFamily}
                  onChange={(e) => updateField(activeField, { fontFamily: e.target.value })}
                  className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-2.5 py-2 text-xs text-[#202020] dark:text-[#F4F3EF]"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
                  Color &amp; Align
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canManage}
                    value={activeCfg.color}
                    onChange={(e) => updateField(activeField, { color: e.target.value })}
                    aria-label="Text color"
                    className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-black/[0.08] bg-transparent p-0.5"
                  />
                  <div className="inline-flex flex-1 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-0.5">
                    {(['left', 'center', 'right'] as const).map((align) => {
                      const AlignIcon =
                        align === 'left'
                          ? AlignLeft
                          : align === 'center'
                            ? AlignCenter
                            : AlignRight;
                      return (
                        <button
                          key={align}
                          type="button"
                          disabled={!canManage}
                          onClick={() => updateField(activeField, { align })}
                          aria-label={`Align ${align}`}
                          className={`flex flex-1 items-center justify-center rounded-lg py-1.5 transition-colors cursor-pointer ${
                            activeCfg.align === align
                              ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                              : 'text-[#777570] hover:text-[#202020]'
                          }`}
                        >
                          <AlignIcon className="h-3.5 w-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={!canManage}
                onClick={() => setLayout(mergeLayoutConfig(DEFAULT_LAYOUT))}
                className="text-[11px] font-medium text-[#777570] hover:text-[#C51E2E] cursor-pointer disabled:opacity-45"
              >
                Reset default positions
              </button>
              <span className="text-[11px] text-[#777570] tabular-nums">{activeCfg.color.toUpperCase()}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Audience Selector & Editable Roster Table */}
      <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="m-0 font-display text-[20px] font-medium tracking-[-0.02em] text-[#202020] dark:text-[#F4F3EF]">
              Recipients &amp; Bulk Issuance
            </h2>
            <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
              Choose your audience, edit any participant&apos;s printed certificate name inline, preview on canvas, and issue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Registered Participants' },
                { id: 'attended', label: 'Attended / Checked-in Only' },
                { id: 'custom', label: 'Custom Category' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => switchAudienceMode(m.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  audienceMode === m.id
                    ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                    : 'bg-[#F4F3EF] dark:bg-[#242321] text-[#777570] dark:text-[#A39E96] hover:text-[#202020]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Label + Search + Issue CTA */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(220px,1fr)_auto] items-end">
          <label className="block space-y-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
            <span>
              {audienceMode === 'custom' ? 'Custom Category Label *' : 'Category / Award Label'}
            </span>
            <input
              type="text"
              value={categoryLabel}
              onChange={(e) => setCategoryLabel(e.target.value)}
              placeholder='e.g. "Top 10 Participants" or "Participant"'
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#242321] px-3.5 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] placeholder:text-[#A39E96]"
            />
          </label>

          <label className="block space-y-1 text-[11px] font-medium text-[#777570] dark:text-[#A39E96]">
            <span>Filter Roster</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777570]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, or code…"
                className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#242321] pl-8 pr-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] placeholder:text-[#A39E96]"
              />
            </div>
          </label>

          <button
            type="button"
            disabled={!canManage || issuing || selectedCount === 0}
            onClick={() => void handleIssueAndSend()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {issuing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {issuing ? 'Issuing & Queueing…' : `Issue & Send (${selectedCount})`}
            </span>
          </button>
        </div>

        {issueFeedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              issueFeedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-[#C51E2E]/10 text-[#C51E2E]'
            }`}
          >
            {issueFeedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{issueFeedback.text}</span>
          </div>
        )}

        {/* Roster Table */}
        <div className="overflow-x-auto rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
          {visibleRoster.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#777570] dark:text-[#A39E96]">
              <Users className="mx-auto h-7 w-7 opacity-45 mb-2" />
              No participants match this filter yet.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-[#F4F3EF]/80 dark:bg-[#171614] text-[11px] font-semibold text-[#777570] dark:text-[#A39E96]">
                  <th className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible participants"
                      className="h-3.5 w-3.5 accent-[#C51E2E] cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2.5">Participant</th>
                  <th className="px-3 py-2.5 min-w-[210px]">Printed Certificate Name</th>
                  <th className="px-3 py-2.5">Attendance &amp; Status</th>
                  <th className="px-3 py-2.5 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {visibleRoster.map((row) => {
                  const isSelected = selectedUserIds.has(row.userId);
                  const editedName = nameOverrides[row.userId] ?? row.profileName;

                  return (
                    <tr
                      key={row.registrationId}
                      className={
                        isSelected
                          ? 'bg-[#C51E2E]/[0.03] dark:bg-[#C51E2E]/[0.06]'
                          : 'hover:bg-[#F4F3EF]/50 dark:hover:bg-white/[0.02]'
                      }
                    >
                      <td className="px-3 py-2.5 align-middle">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(row.userId)}
                          aria-label={`Select ${row.profileName}`}
                          className="h-3.5 w-3.5 accent-[#C51E2E] cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <div className="font-medium text-[#202020] dark:text-[#F4F3EF]">
                          {row.profileName}
                        </div>
                        <div className="text-[11px] text-[#777570] dark:text-[#A39E96]">
                          {row.email || <span className="text-amber-600">No email on file</span>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <input
                          type="text"
                          value={editedName}
                          onChange={(e) =>
                            setNameOverrides((prev) => ({
                              ...prev,
                              [row.userId]: e.target.value,
                            }))
                          }
                          aria-label={`Certificate name for ${row.profileName}`}
                          className={`w-full rounded-lg border px-2.5 py-1.5 text-xs text-[#202020] dark:text-[#F4F3EF] transition-colors ${
                            isSelected
                              ? 'border-[#C51E2E]/40 bg-[#FCFBF8] dark:bg-[#242321]'
                              : 'border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF]/60 dark:bg-[#171614]'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.checkedInAt ? (
                            <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Checked In
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2 py-0.5 text-[10px] font-medium text-[#777570]">
                              {row.status}
                            </span>
                          )}
                          {row.existingCert && (
                            <span
                              title={`Issued ${new Date(row.existingCert.issuedAt).toLocaleDateString()}`}
                              className="rounded-full bg-[#C51E2E]/10 px-2 py-0.5 text-[10px] font-medium text-[#C51E2E] tabular-nums"
                            >
                              {row.existingCert.categoryLabel} · {row.existingCert.certificateCode}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-middle text-right">
                        <button
                          type="button"
                          onClick={() => setPreviewRow(row)}
                          className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-2.5 py-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] hover:border-[#C51E2E]/50 cursor-pointer"
                        >
                          <Eye className="h-3 w-3 text-[#C51E2E]" />
                          <span>Preview</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Single-Row Canvas Preview Modal */}
      {previewRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-preview-modal-title"
          onClick={() => setPreviewRow(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.1] space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3
                  id="cert-preview-modal-title"
                  className="m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]"
                >
                  Certificate Preview — {nameOverrides[previewRow.userId] || previewRow.profileName}
                </h3>
                <p className="mt-0.5 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
                  Category: {categoryLabel.trim() || 'Participant'} · {previewRow.existingCert?.certificateCode || 'EDC-PREVIEW-001'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRow(null)}
                aria-label="Close preview"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F3EF] dark:bg-[#242321] text-[#55534E] hover:text-[#202020] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF]">
              <canvas
                ref={modalCanvasRef}
                className="block h-auto w-full"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={downloadPreviewModalPng}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-medium text-[#FCFBF8] dark:text-[#202020] hover:opacity-90 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Sample PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewRow(null)}
                className="rounded-full border border-black/[0.08] dark:border-white/[0.1] px-4 py-2 text-xs font-medium text-[#55534E] dark:text-[#B5B0A8] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
