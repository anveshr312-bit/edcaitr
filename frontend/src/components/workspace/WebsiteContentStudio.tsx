'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  Globe,
  History,
  Image as ImageIcon,
  LayoutTemplate,
  Mail,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { invalidateSiteContentCache } from '../../lib/clientCache';
import type { SiteContentPayload } from '../../lib/content/siteContent';

type StudioTab =
  | 'hero'
  | 'initiatives'
  | 'people'
  | 'partners'
  | 'about'
  | 'contact'
  | 'handover';

const TAB_ITEMS: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
  { id: 'hero', label: 'Hero & Visibility', icon: <LayoutTemplate className="h-3.5 w-3.5" /> },
  { id: 'initiatives', label: 'Initiatives & Summit', icon: <Calendar className="h-3.5 w-3.5" /> },
  { id: 'people', label: 'Speakers & Investors', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'partners', label: 'Organisations & Impact', icon: <Building2 className="h-3.5 w-3.5" /> },
  { id: 'about', label: 'About & History', icon: <History className="h-3.5 w-3.5" /> },
  { id: 'contact', label: 'Contact & Footer', icon: <Mail className="h-3.5 w-3.5" /> },
  { id: 'handover', label: 'Handover & Backup', icon: <FileJson className="h-3.5 w-3.5" /> },
];

const QUICK_IMAGE_PRESETS = [
  { label: 'E-Summit Stage', url: '/Images/events/edc-event-22.webp' },
  { label: 'PitchBiz Floor', url: '/Images/events/edc-event-07.jpg' },
  { label: 'Kriyeta Sprint', url: '/Images/events/edc-event-17.jpg' },
  { label: 'AIIH FabLab', url: '/Images/events/edc-event-16.jpg' },
  { label: 'Masterclass Room', url: '/Images/events/edc-event-19.webp' },
  { label: 'enTALKS Dialogue', url: '/Images/events/edc-event-26.webp' },
  { label: 'Founders Cohort', url: '/Images/events/edc-event-27.webp' },
  { label: 'Community Gala', url: '/Images/events/edc-event-12.jpg' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#191817] px-3 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] placeholder:text-[#777570] focus:border-[#C51E2E] focus:outline-none focus:ring-2 focus:ring-[#C51E2E]/20 transition-colors';

const TEXTAREA_CLASS = `${INPUT_CLASS} min-h-[82px] resize-y leading-relaxed`;

const LABEL_CLASS =
  'block text-[11px] font-semibold uppercase tracking-wider text-[#6D6A64] dark:text-[#A8A39B] mb-1.5';

const CARD_CLASS =
  'rounded-[22px] border border-black/[0.06] dark:border-white/[0.09] bg-[#FCFBF8] dark:bg-[#22211F] p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.08)]';

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const nextIdx = index + delta;
  if (nextIdx < 0 || nextIdx >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(nextIdx, 0, item);
  return copy;
}

interface ImageFieldProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onUploadFile: (file: File) => Promise<string | null>;
  uploading: boolean;
}

function ImageField({
  label = 'Photo / Logo URL',
  value,
  onChange,
  onUploadFile,
  uploading,
}: ImageFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-2">
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-black/10 dark:border-white/15 bg-black/5 dark:bg-white/5 flex items-center justify-center">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Preview" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-4 w-4 text-[#777570]" />
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/Images/events/... or https://..."
          className={`${INPUT_CLASS} flex-1 min-w-[180px]`}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const url = await onUploadFile(file);
            if (url) onChange(url);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.12] dark:border-white/[0.15] bg-white dark:bg-[#2B2926] px-3 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] hover:border-[#C51E2E] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <span className="text-[11px] text-[#777570]">Presets:</span>
        {QUICK_IMAGE_PRESETS.slice(0, 5).map((preset) => (
          <button
            key={preset.url}
            type="button"
            onClick={() => onChange(preset.url)}
            className="rounded-full border border-black/[0.08] dark:border-white/[0.12] px-2 py-0.5 text-[10px] text-[#55534E] dark:text-[#B5B0A8] hover:border-[#C51E2E] hover:text-[#C51E2E] transition-colors cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function WebsiteContentStudio({
  initialContent,
}: {
  initialContent: SiteContentPayload;
}) {
  const [content, setContent] = useState<SiteContentPayload>(initialContent);
  const [activeTab, setActiveTab] = useState<StudioTab>('hero');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const updateContent = (updater: (prev: SiteContentPayload) => SiteContentPayload) => {
    setContent((prev) => updater(prev));
    setDirty(true);
    setStatus(null);
  };

  const handleUploadFile = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setStatus({ ok: false, msg: data.error || 'Image upload failed.' });
        return null;
      }
      return data.url as string;
    } catch (err: unknown) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Network error uploading image.',
      });
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, msg: json.error || 'Failed to publish changes.' });
        return;
      }
      const nextData = (json.data ?? content) as SiteContentPayload;
      setContent(nextData);
      invalidateSiteContentCache(nextData);
      setDirty(false);
      setStatus({
        ok: true,
        msg: json.message || 'Published live! Visitors immediately see your updates.',
      });
    } catch (err: unknown) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Network error publishing updates.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `edc-site-content-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setStatus({ ok: false, msg: 'Invalid backup JSON file.' });
        return;
      }
      setContent((prev) => ({ ...prev, ...parsed }));
      setDirty(true);
      setStatus({
        ok: true,
        msg: 'Snapshot loaded into editor. Review any section and click "Publish Live" to save.',
      });
    } catch {
      setStatus({ ok: false, msg: 'Could not parse JSON snapshot file.' });
    }
  };

  const hero = content.hero;
  const summit = content.summit;
  const announcement = content.announcement;
  const visibility = content.sectionVisibility;
  const initiatives = content.initiatives ?? [];
  const speakers = content.speakers ?? [];
  const investors = content.investors ?? [];
  const partners = (content as any).partners ?? [];
  const metrics = content.metrics ?? [];
  const about = content.about;
  const milestones = about?.milestones ?? [];
  const objectives = about?.objectives ?? [];
  const contact = content.contact;
  const channels = contact?.channels ?? [];
  const footer = content.footer;

  return (
    <div className="space-y-5">
      {/* Studio Action Header */}
      <section className={`${CARD_CLASS} flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] dark:border-white/[0.12] px-2.5 py-1 text-xs font-medium text-[#55534E] dark:text-[#B5B0A8] hover:text-[#202020] dark:hover:text-white no-underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Workspace Hub</span>
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C51E2E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#C51E2E] dark:text-[#FB7185]">
              <Sparkles className="h-3 w-3" />
              No-Code CMS
            </span>
            {dirty && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Unsaved edits
              </span>
            )}
          </div>
          <h1 className="m-0 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#202020] dark:text-[#F4F3EF]">
            Website Content Studio
          </h1>
          <p className="m-0 max-w-2xl text-xs sm:text-sm text-[#6D6A64] dark:text-[#A8A39B]">
            Update hero headlines, initiatives, speakers, investors, partner organisations, history timeline,
            contact desks, and footer details from here—no codebase or GitHub edits required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2B2926] px-4 py-2 text-xs font-semibold text-[#202020] dark:text-[#F4F3EF] hover:border-black/25 no-underline transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>View Public Site</span>
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="inline-flex items-center gap-2 rounded-full bg-[#C51E2E] hover:bg-[#A61725] px-5 py-2 text-xs font-semibold text-white shadow-[0_10px_22px_-8px_rgba(197,30,46,0.55)] transition-all cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </section>

      {status && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
            status.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200'
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      {/* Horizontal Tab Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-black/[0.06] dark:border-white/[0.09] bg-[#FCFBF8] dark:bg-[#22211F] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TAB_ITEMS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#202020] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020] shadow-xs'
                  : 'text-[#6D6A64] dark:text-[#A8A39B] hover:text-[#202020] dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: HERO & SECTION VISIBILITY */}
      {activeTab === 'hero' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`${CARD_CLASS} lg:col-span-7 space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              Homepage Hero Section
            </h2>
            <div>
              <label className={LABEL_CLASS}>Eyebrow Label</label>
              <input
                type="text"
                value={hero.eyebrow}
                onChange={(e) =>
                  updateContent((p) => ({ ...p, hero: { ...p.hero, eyebrow: e.target.value } }))
                }
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>Main Headline</label>
                <input
                  type="text"
                  value={hero.headline}
                  onChange={(e) =>
                    updateContent((p) => ({ ...p, hero: { ...p.hero, headline: e.target.value } }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Highlighted Crimson Word(s)</label>
                <input
                  type="text"
                  value={hero.headlineAccent}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      hero: { ...p.hero, headlineAccent: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS}>Hero Description</label>
              <textarea
                value={hero.description}
                onChange={(e) =>
                  updateContent((p) => ({
                    ...p,
                    hero: { ...p.hero, description: e.target.value },
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>Primary Button Label</label>
                <input
                  type="text"
                  value={hero.primaryBtn?.label || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      hero: {
                        ...p.hero,
                        primaryBtn: { ...p.hero.primaryBtn, label: e.target.value },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Primary Button URL</label>
                <input
                  type="text"
                  value={hero.primaryBtn?.link || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      hero: {
                        ...p.hero,
                        primaryBtn: { ...p.hero.primaryBtn, link: e.target.value },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className={`${CARD_CLASS} space-y-3.5`}>
              <div className="flex items-center justify-between">
                <h3 className="m-0 font-display text-base font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Top Announcement Banner
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(announcement?.enabled)}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        announcement: { ...p.announcement, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Active</span>
                </label>
              </div>
              <div>
                <label className={LABEL_CLASS}>Badge Text</label>
                <input
                  type="text"
                  value={announcement?.badge || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      announcement: { ...p.announcement, badge: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Banner Copy</label>
                <input
                  type="text"
                  value={announcement?.text || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      announcement: { ...p.announcement, text: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Banner Destination URL</label>
                <input
                  type="text"
                  value={announcement?.link || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      announcement: { ...p.announcement, link: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className={`${CARD_CLASS} space-y-3`}>
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#C51E2E]" />
                <h3 className="m-0 font-display text-base font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Homepage Section Visibility
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(
                  [
                    ['summit', 'E-Summit Section'],
                    ['metrics', 'Impact Metrics'],
                    ['initiatives', 'Our Initiatives'],
                    ['speakers', 'Keynote Speakers'],
                    ['investors', 'Investors & VCs'],
                    ['partners', 'Organisations'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-black/[0.08] dark:border-white/[0.1] px-3 py-2 cursor-pointer"
                  >
                    <span className="font-medium text-[#202020] dark:text-[#F4F3EF]">{label}</span>
                    <input
                      type="checkbox"
                      checked={(visibility as any)?.[key] !== false}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          sectionVisibility: {
                            ...p.sectionVisibility,
                            [key]: e.target.checked,
                          },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INITIATIVES & E-SUMMIT */}
      {activeTab === 'initiatives' && (
        <div className="space-y-5">
          <div className={`${CARD_CLASS} space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              Flagship E-Summit Highlight
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>Summit Title</label>
                <input
                  type="text"
                  value={summit.title}
                  onChange={(e) =>
                    updateContent((p) => ({ ...p, summit: { ...p.summit, title: e.target.value } }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Subtitle</label>
                <input
                  type="text"
                  value={summit.subtitle}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      summit: { ...p.summit, subtitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Event Dates Text</label>
                <input
                  type="text"
                  value={summit.datesText}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      summit: { ...p.summit, datesText: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Venue</label>
                <input
                  type="text"
                  value={summit.venue}
                  onChange={(e) =>
                    updateContent((p) => ({ ...p, summit: { ...p.summit, venue: e.target.value } }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Linked Event Slug</label>
                <input
                  type="text"
                  value={summit.slug || ''}
                  onChange={(e) =>
                    updateContent((p) => ({ ...p, summit: { ...p.summit, slug: e.target.value } }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Initiatives Heading</label>
                <input
                  type="text"
                  value={content.sectionHeaders?.initiatives?.title || 'Our Initiatives'}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      sectionHeaders: {
                        ...p.sectionHeaders,
                        initiatives: {
                          ...p.sectionHeaders.initiatives,
                          title: e.target.value,
                        },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <ImageField
                label="E-Summit Crest / Section Photo"
                value={summit.image || '/events/e-summit-2026-crest.png'}
                onChange={(url) =>
                  updateContent((p) => ({ ...p, summit: { ...p.summit, image: url } }))
                }
                onUploadFile={handleUploadFile}
                uploading={uploading}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>E-Summit Summary</label>
              <textarea
                value={summit.summary}
                onChange={(e) =>
                  updateContent((p) => ({ ...p, summit: { ...p.summit, summary: e.target.value } }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>
          </div>

          <div className={`${CARD_CLASS} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Our Initiatives Accordion Panels ({initiatives.length})
                </h2>
                <p className="m-0 text-xs text-[#6D6A64] dark:text-[#A8A39B]">
                  Appears in the homepage Accordion Gallery across desktop &amp; mobile.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    initiatives: [
                      ...p.initiatives,
                      {
                        code: 'NEW',
                        title: 'New Flagship Initiative',
                        cadence: 'Annual Edition',
                        summary: 'Describe how student founders participate in this initiative.',
                        link: '/events',
                        btnLabel: 'Explore Initiative',
                        image: '/Images/events/edc-event-22.webp',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#202020] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Initiative</span>
              </button>
            </div>

            <div className="space-y-4">
              {initiatives.map((item, idx) => (
                <div
                  key={`${item.code}-${idx}`}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/70 dark:bg-[#191817]/70 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#C51E2E]">
                      Panel #{idx + 1} · {item.title}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Move up"
                        disabled={idx === 0}
                        onClick={() =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: moveItem(p.initiatives, idx, -1),
                          }))
                        }
                        className="rounded-lg border border-black/10 dark:border-white/10 p-1.5 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move down"
                        disabled={idx === initiatives.length - 1}
                        onClick={() =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: moveItem(p.initiatives, idx, 1),
                          }))
                        }
                        className="rounded-lg border border-black/10 dark:border-white/10 p-1.5 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove initiative"
                        onClick={() =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: p.initiatives.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded-lg border border-red-500/20 text-red-600 p-1.5 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Title</label>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: p.initiatives.map((it, i) =>
                              i === idx ? { ...it, title: e.target.value } : it
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Cadence / Sublabel</label>
                      <input
                        type="text"
                        value={item.cadence || ''}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: p.initiatives.map((it, i) =>
                              i === idx ? { ...it, cadence: e.target.value } : it
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Link Path (/events/...)</label>
                      <input
                        type="text"
                        value={item.link || ''}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            initiatives: p.initiatives.map((it, i) =>
                              i === idx ? { ...it, link: e.target.value } : it
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <ImageField
                    label="Panel Artwork"
                    value={item.image || ''}
                    onChange={(url) =>
                      updateContent((p) => ({
                        ...p,
                        initiatives: p.initiatives.map((it, i) =>
                          i === idx ? { ...it, image: url } : it
                        ),
                      }))
                    }
                    onUploadFile={handleUploadFile}
                    uploading={uploading}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SPEAKERS & INVESTORS */}
      {activeTab === 'people' && (
        <div className="space-y-6">
          {(
            [
              {
                key: 'speakers' as const,
                heading: 'Keynote Speakers Archive',
                list: speakers,
                defaultRole: 'Keynote Speaker',
                defaultOrg: 'Ecosystem Leader',
                defaultEdition: 'E-Summit Keynote',
              },
              {
                key: 'investors' as const,
                heading: 'Angel Investors & VCs',
                list: investors,
                defaultRole: 'Angel Investor',
                defaultOrg: 'Venture Partner',
                defaultEdition: 'PitchBiz Jury',
              },
            ] as const
          ).map((group) => (
            <div key={group.key} className={`${CARD_CLASS} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                    {group.heading} ({group.list.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateContent((p) => ({
                      ...p,
                      [group.key]: [
                        {
                          id: `${group.key}-${Date.now()}`,
                          name: 'New Dignitary',
                          designation: group.defaultRole,
                          organization: group.defaultOrg,
                          image: '/Past Speakers/Piyush Mishra.jpg',
                          alt: 'Dignitary at EDC Acropolis',
                          edition: group.defaultEdition,
                          category: group.key === 'speakers' ? 'speaker' : 'investor',
                          offsetY: 0,
                        },
                        ...p[group.key],
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#202020] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add {group.key === 'speakers' ? 'Speaker' : 'Investor'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {group.list.map((person, idx) => (
                  <div
                    key={person.id || idx}
                    className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#C51E2E] truncate">
                        {person.name || 'Unnamed'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: moveItem(p[group.key], idx, -1),
                            }))
                          }
                          className="rounded-lg border border-black/10 dark:border-white/10 p-1 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === group.list.length - 1}
                          onClick={() =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: moveItem(p[group.key], idx, 1),
                            }))
                          }
                          className="rounded-lg border border-black/10 dark:border-white/10 p-1 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: p[group.key].filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded-lg border border-red-500/20 text-red-600 p-1 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>Full Name</label>
                        <input
                          type="text"
                          value={person.name}
                          onChange={(e) =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: p[group.key].map((entry, i) =>
                                i === idx ? { ...entry, name: e.target.value } : entry
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Organisation</label>
                        <input
                          type="text"
                          value={person.organization}
                          onChange={(e) =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: p[group.key].map((entry, i) =>
                                i === idx ? { ...entry, organization: e.target.value } : entry
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Designation</label>
                        <input
                          type="text"
                          value={person.designation}
                          onChange={(e) =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: p[group.key].map((entry, i) =>
                                i === idx ? { ...entry, designation: e.target.value } : entry
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Edition / Track</label>
                        <input
                          type="text"
                          value={person.edition || ''}
                          onChange={(e) =>
                            updateContent((p) => ({
                              ...p,
                              [group.key]: p[group.key].map((entry, i) =>
                                i === idx ? { ...entry, edition: e.target.value } : entry
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <ImageField
                      label="Portrait Photo"
                      value={person.image || ''}
                      onChange={(url) =>
                        updateContent((p) => ({
                          ...p,
                          [group.key]: p[group.key].map((entry, i) =>
                            i === idx ? { ...entry, image: url } : entry
                          ),
                        }))
                      }
                      onUploadFile={handleUploadFile}
                      uploading={uploading}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: PARTNER ORGANISATIONS & IMPACT METRICS */}
      {activeTab === 'partners' && (
        <div className="space-y-6">
          <div className={`${CARD_CLASS} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Partner Organisations ({partners.length})
                </h2>
                <p className="m-0 text-xs text-[#6D6A64] dark:text-[#A8A39B]">
                  Displayed in &ldquo;Organisations That Back Us&rdquo; marquee &amp; grid.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    partners: [
                      ...((p as any).partners ?? []),
                      {
                        name: 'New Partner Organisation',
                        role: 'Ecosystem & Venture Partner',
                        focus: 'Mentorship & deal-flow',
                        logo: '/partners/aiih-foundation.png',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#202020] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Organisation</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {partners.map((partner: any, idx: number) => (
                <div
                  key={`${partner.name}-${idx}`}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C51E2E]">{partner.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateContent((p) => ({
                          ...p,
                          partners: ((p as any).partners ?? []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                      className="rounded-lg border border-red-500/20 text-red-600 p-1 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={LABEL_CLASS}>Organisation Name</label>
                      <input
                        type="text"
                        value={partner.name}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            partners: ((p as any).partners ?? []).map((item: any, i: number) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Partnership Role</label>
                      <input
                        type="text"
                        value={partner.role}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            partners: ((p as any).partners ?? []).map((item: any, i: number) =>
                              i === idx ? { ...item, role: e.target.value } : item
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <ImageField
                    label="Organisation Logo"
                    value={partner.logo || ''}
                    onChange={(url) =>
                      updateContent((p) => ({
                        ...p,
                        partners: ((p as any).partners ?? []).map((item: any, i: number) =>
                          i === idx ? { ...item, logo: url } : item
                        ),
                      }))
                    }
                    onUploadFile={handleUploadFile}
                    uploading={uploading}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className={`${CARD_CLASS} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                Our Audited Numbers / Impact Metrics ({metrics.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    metrics: [
                      ...(p.metrics ?? []),
                      { value: '0+', label: 'New Metric', detail: 'Add supporting detail' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#202020] dark:bg-[#F4F3EF] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#171614] border-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Metric</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>Section Heading</label>
                <input
                  type="text"
                  value={content.sectionHeaders?.metrics?.title || 'Our Audited Numbers'}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      sectionHeaders: {
                        ...p.sectionHeaders,
                        metrics: {
                          ...p.sectionHeaders.metrics,
                          title: e.target.value,
                        },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Section Subtitle / Description</label>
                <input
                  type="text"
                  value={content.sectionHeaders?.metrics?.subtitle || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      sectionHeaders: {
                        ...p.sectionHeaders,
                        metrics: {
                          ...p.sectionHeaders.metrics,
                          subtitle: e.target.value,
                        },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {metrics.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#6D6A64] dark:text-[#A8A39B]">
                      Metric #{idx + 1}
                    </span>
                    {metrics.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateContent((p) => ({
                            ...p,
                            metrics: p.metrics.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded-lg p-1 text-[#777570] hover:text-rose-500 border-0 bg-transparent cursor-pointer"
                        title="Remove metric"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={LABEL_CLASS}>Headline Figure</label>
                      <input
                        type="text"
                        value={m.value}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            metrics: p.metrics.map((item, i) =>
                              i === idx ? { ...item, value: e.target.value } : item
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Metric Label</label>
                      <input
                        type="text"
                        value={m.label}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            metrics: p.metrics.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Supporting Detail</label>
                    <input
                      type="text"
                      value={m.detail}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          metrics: p.metrics.map((item, i) =>
                            i === idx ? { ...item, detail: e.target.value } : item
                          ),
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ABOUT & INSTITUTIONAL HISTORY */}
      {activeTab === 'about' && (
        <div className="space-y-6">
          <div className={`${CARD_CLASS} space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              About Page Narrative
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>Page Title</label>
                <input
                  type="text"
                  value={about.heroTitle}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      about: { ...p.about, heroTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Page Subtitle</label>
                <input
                  type="text"
                  value={about.heroSubtitle}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      about: { ...p.about, heroSubtitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS}>Mission Statement</label>
              <textarea
                value={about.mission}
                onChange={(e) =>
                  updateContent((p) => ({
                    ...p,
                    about: { ...p.about, mission: e.target.value },
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Vision Statement</label>
              <textarea
                value={about.vision}
                onChange={(e) =>
                  updateContent((p) => ({
                    ...p,
                    about: { ...p.about, vision: e.target.value },
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>
          </div>

          <div className={`${CARD_CLASS} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Institutional History &amp; Milestones ({milestones.length})
                </h2>
                <p className="m-0 text-xs text-[#6D6A64] dark:text-[#A8A39B]">
                  Appears in &ldquo;Key Institutional Milestones&rdquo; on the About page.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    about: {
                      ...p.about,
                      milestones: [
                        ...p.about.milestones,
                        {
                          year: String(new Date().getFullYear()),
                          title: 'New Institutional Milestone',
                          desc: 'Describe what EDC Acropolis achieved this year.',
                        },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#202020] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Milestone Year</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {milestones.map((m, idx) => (
                <div
                  key={`${m.year}-${idx}`}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C51E2E]">{m.year}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateContent((p) => ({
                          ...p,
                          about: {
                            ...p.about,
                            milestones: p.about.milestones.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      className="rounded-lg border border-red-500/20 text-red-600 p-1 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className={LABEL_CLASS}>Year</label>
                      <input
                        type="text"
                        value={m.year}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            about: {
                              ...p.about,
                              milestones: p.about.milestones.map((item, i) =>
                                i === idx ? { ...item, year: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className={LABEL_CLASS}>Milestone Title</label>
                      <input
                        type="text"
                        value={m.title}
                        onChange={(e) =>
                          updateContent((p) => ({
                            ...p,
                            about: {
                              ...p.about,
                              milestones: p.about.milestones.map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Summary</label>
                    <input
                      type="text"
                      value={m.desc}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          about: {
                            ...p.about,
                            milestones: p.about.milestones.map((item, i) =>
                              i === idx ? { ...item, desc: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`${CARD_CLASS} space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              Core Objectives ({objectives.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {objectives.map((obj, idx) => (
                <div
                  key={obj.num || idx}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-2.5"
                >
                  <div>
                    <label className={LABEL_CLASS}>Title</label>
                    <input
                      type="text"
                      value={obj.title}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          about: {
                            ...p.about,
                            objectives: p.about.objectives.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Description</label>
                    <textarea
                      value={obj.desc}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          about: {
                            ...p.about,
                            objectives: p.about.objectives.map((item, i) =>
                              i === idx ? { ...item, desc: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CONTACT DETAILS & FOOTER */}
      {activeTab === 'contact' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`${CARD_CLASS} space-y-3.5`}>
              <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                Contact Page Details
              </h2>
              <div>
                <label className={LABEL_CLASS}>Contact Page Heading</label>
                <input
                  type="text"
                  value={contact.title}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      contact: { ...p.contact, title: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Contact Intro Copy</label>
                <textarea
                  value={contact.description}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      contact: { ...p.contact, description: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Office Working Hours</label>
                  <input
                    type="text"
                    value={contact.hours?.timing || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        contact: {
                          ...p.contact,
                          hours: { ...p.contact.hours, timing: e.target.value },
                        },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Holiday Note</label>
                  <input
                    type="text"
                    value={contact.hours?.notes || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        contact: {
                          ...p.contact,
                          hours: { ...p.contact.hours, notes: e.target.value },
                        },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Campus Address</label>
                <input
                  type="text"
                  value={contact.venue?.address || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      contact: {
                        ...p.contact,
                        venue: { ...p.contact.venue, address: e.target.value },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className={`${CARD_CLASS} space-y-3.5`}>
              <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                Footer &amp; Social Handles
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Primary Email</label>
                  <input
                    type="email"
                    value={footer.email || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        footer: { ...p.footer, email: e.target.value },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Phone / Secretariat</label>
                  <input
                    type="text"
                    value={footer.phone || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        footer: { ...p.footer, phone: e.target.value },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Footer Showcase Subtitle</label>
                <input
                  type="text"
                  value={footer.tagline || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      footer: { ...p.footer, tagline: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Footer Campus Address</label>
                <input
                  type="text"
                  value={footer.address || ''}
                  onChange={(e) =>
                    updateContent((p) => ({
                      ...p,
                      footer: { ...p.footer, address: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Instagram URL</label>
                  <input
                    type="url"
                    value={footer.instagram || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        footer: { ...p.footer, instagram: e.target.value },
                        contact: {
                          ...p.contact,
                          instagram: { ...p.contact.instagram, url: e.target.value },
                        },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>LinkedIn URL</label>
                  <input
                    type="url"
                    value={footer.linkedin || ''}
                    onChange={(e) =>
                      updateContent((p) => ({
                        ...p,
                        footer: { ...p.footer, linkedin: e.target.value },
                        contact: {
                          ...p.contact,
                          linkedin: { ...p.contact.linkedin, url: e.target.value },
                        },
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={`${CARD_CLASS} space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              Official Contact Desks ({channels.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {channels.map((ch, idx) => (
                <div
                  key={ch.id || idx}
                  className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-[#191817]/75 p-4 space-y-2.5"
                >
                  <div>
                    <label className={LABEL_CLASS}>Desk Title</label>
                    <input
                      type="text"
                      value={ch.title}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            channels: p.contact.channels.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Desk Email</label>
                    <input
                      type="email"
                      value={ch.email}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            channels: p.contact.channels.map((item, i) =>
                              i === idx ? { ...item, email: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Description</label>
                    <input
                      type="text"
                      value={ch.description}
                      onChange={(e) =>
                        updateContent((p) => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            channels: p.contact.channels.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item
                            ),
                          },
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: HANDOVER & BACKUP */}
      {activeTab === 'handover' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`${CARD_CLASS} lg:col-span-7 space-y-4`}>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#C51E2E]" />
              <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
                Future Batch Handover Guide (Zero Code Required)
              </h2>
            </div>
            <ol className="m-0 space-y-3 pl-5 text-xs sm:text-sm leading-relaxed text-[#4E4C47] dark:text-[#C5C0B8]">
              <li>
                <strong>No GitHub or laptop setup needed:</strong> Any approved{' '}
                <strong>Core Team</strong>, <strong>Advisor</strong>, or <strong>Director</strong>{' '}
                can sign in from any browser or phone at <code>/account</code>, open{' '}
                <strong>Workspace Hub → Site Content</strong>, and update any copy or photo.
              </li>
              <li>
                <strong>Durable Cloud Storage:</strong> Clicking <strong>Publish Live</strong>{' '}
                writes changes directly into Supabase Postgres (<code>site_settings</code>), so
                updates persist across server restarts and future deployments.
              </li>
              <li>
                <strong>Events &amp; Core Team updates happen automatically:</strong> New events
                created in <strong>Events Desk</strong> and newly approved{' '}
                <strong>Core Team / Anchors</strong> automatically populate the public{' '}
                <code>/events</code>, <code>/team</code>, and Workspace Calendar views without
                manual content edits.
              </li>
              <li>
                <strong>Before major overhauls:</strong> Download a JSON snapshot on the right so
                you can instantly roll back if needed.
              </li>
            </ol>
          </div>

          <div className={`${CARD_CLASS} lg:col-span-5 space-y-4`}>
            <h2 className="m-0 font-display text-lg font-semibold text-[#202020] dark:text-[#F4F3EF]">
              Snapshot Backup &amp; Restore
            </h2>
            <p className="m-0 text-xs text-[#6D6A64] dark:text-[#A8A39B]">
              Download all homepage, initiatives, speakers, investors, organisations, history, and
              contact copy as a portable JSON file.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#202020] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Snapshot</span>
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) await handleImportJson(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.12] dark:border-white/[0.16] px-4 py-2 text-xs font-semibold text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Restore Snapshot</span>
              </button>
            </div>
            {content.lastUpdated && (
              <p className="m-0 text-[11px] text-[#777570]">
                Last published: {new Date(content.lastUpdated).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
