'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Sparkles,
  Users,
  Briefcase,
  Calendar,
  Upload,
  Plus,
  Trash2,
  Edit2,
  Save,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  BookOpen,
  RefreshCw,
  X,
} from 'lucide-react';
import defaultContent from '../../../data/siteContent.json';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

interface SpeakerItem {
  id: string;
  name: string;
  designation: string;
  organization: string;
  image?: string;
  alt?: string;
  edition?: string;
  category?: 'speaker' | 'investor';
  offsetY?: number;
}

interface SummitConfig {
  title: string;
  subtitle: string;
  badge: string;
  datesText: string;
  venue: string;
  summary: string;
  slug?: string;
}

export default function WorkspaceContentCMSPage() {
  const [activeTab, setActiveTab] = useState<'speakers' | 'investors' | 'summit' | 'uploader' | 'guide'>('speakers');
  const [speakers, setSpeakers] = useState<SpeakerItem[]>(defaultContent.speakers as SpeakerItem[]);
  const [investors, setInvestors] = useState<SpeakerItem[]>(defaultContent.investors as SpeakerItem[]);
  const [summit, setSummit] = useState<SummitConfig>(defaultContent.summit);

  const [editingItem, setEditingItem] = useState<{ type: 'speaker' | 'investor'; item: SpeakerItem; index: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load latest content on mount
  useEffect(() => {
    fetch('/api/content')
      .then((r) => r.json())
      .then((data) => {
        if (data.speakers) setSpeakers(data.speakers);
        if (data.investors) setInvestors(data.investors);
        if (data.summit) setSummit(data.summit);
      })
      .catch((err) => console.warn('Using local siteContent defaults:', err));
  }, []);

  const handleSaveAll = async () => {
    setIsSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summit, speakers, investors }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveStatus({ ok: true, msg: 'Changes published live across the website!' });
      } else {
        setSaveStatus({ ok: false, msg: data.error || 'Failed to save content' });
      }
    } catch (err: any) {
      setSaveStatus({ ok: false, msg: err.message || 'Network error saving content' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        return data.url;
      }
      alert('Upload failed: ' + (data.error || 'Unknown error'));
      return null;
    } catch (err: any) {
      alert('Upload error: ' + err.message);
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleImagePickerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploadedUrl = await handleFileUpload(file);
    if (uploadedUrl && editingItem) {
      setEditingItem({
        ...editingItem,
        item: { ...editingItem.item, image: uploadedUrl },
      });
    }
  };

  const handleAddNew = (type: 'speaker' | 'investor') => {
    const newItem: SpeakerItem = {
      id: `${type}-${Date.now()}`,
      name: type === 'speaker' ? 'New Speaker' : 'New Investor',
      designation: type === 'speaker' ? 'Keynote Speaker' : 'Angel Investor',
      organization: 'Ecosystem Partner',
      image: '/Past Speakers/Piyush Mishra.jpg',
      alt: 'Dignitary at EDC Acropolis',
      edition: type === 'speaker' ? 'E-Summit Keynote' : 'PitchBiz Jury',
      category: type,
      offsetY: 0,
    };
    if (type === 'speaker') {
      const updated = [newItem, ...speakers];
      setSpeakers(updated);
      setEditingItem({ type: 'speaker', item: newItem, index: 0 });
    } else {
      const updated = [newItem, ...investors];
      setInvestors(updated);
      setEditingItem({ type: 'investor', item: newItem, index: 0 });
    }
  };

  const handleDelete = (type: 'speaker' | 'investor', index: number) => {
    if (!confirm('Are you sure you want to remove this entry?')) return;
    if (type === 'speaker') {
      setSpeakers(speakers.filter((_, i) => i !== index));
    } else {
      setInvestors(investors.filter((_, i) => i !== index));
    }
    if (editingItem?.index === index) setEditingItem(null);
  };

  const handleSaveModal = () => {
    if (!editingItem) return;
    if (editingItem.type === 'speaker') {
      const updated = [...speakers];
      updated[editingItem.index] = editingItem.item;
      setSpeakers(updated);
    } else {
      const updated = [...investors];
      updated[editingItem.index] = editingItem.item;
      setInvestors(updated);
    }
    setEditingItem(null);
  };

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar />
      <div className="rounded-[24px] bg-[#202020] dark:bg-[#191816] text-[#FCFBF8] p-5 sm:p-8 shadow-[0_18px_42px_-18px_rgba(20,20,20,0.4)] font-sans">
        <div className="mx-auto max-w-6xl">
        {/* Navigation Breadcrumb & Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Workspace
              </Link>
              <span className="text-white/20">/</span>
              <span className="text-xs text-[#C01E30] font-semibold">
                Site Content &amp; Legacy CMS
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white">
              Zero-Code Website CMS
            </h1>
            <p className="mt-1 text-sm text-white/60 max-w-2xl">
              Add, edit, or replace keynote speakers, angel investors, and E-Summit information in real-time. Anyone who takes over the legacy can update this website visually without writing a single line of code.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View Live Website
            </Link>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#C01E30] hover:bg-[#a01827] text-white text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save &amp; Publish Live
            </button>
          </div>
        </div>

        {/* Save Status Notification Banner */}
        {saveStatus && (
          <div
            className={`mb-6 p-4 rounded-xl border flex items-center justify-between ${
              saveStatus.ok
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {saveStatus.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <AlertCircle className="h-5 w-5 text-rose-400" />}
              <span className="text-sm font-medium">{saveStatus.msg}</span>
            </div>
            <button
              onClick={() => setSaveStatus(null)}
              aria-label="Dismiss status"
              className="text-xs text-white/60 hover:text-white transition-colors px-2 py-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3 mb-8">
          <button
            type="button"
            onClick={() => setActiveTab('speakers')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'speakers'
                ? 'bg-[#C01E30] text-white shadow'
                : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Keynote Speakers ({speakers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('investors')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'investors'
                ? 'bg-[#C01E30] text-white shadow'
                : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" /> Angel Investors &amp; VCs ({investors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('summit')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'summit'
                ? 'bg-[#C01E30] text-white shadow'
                : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> E-Summit Conclave Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('uploader')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'uploader'
                ? 'bg-[#C01E30] text-white shadow'
                : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Upload className="h-3.5 w-3.5" /> Image Uploader Tool
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'guide'
                ? 'bg-[#C01E30] text-white shadow'
                : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Legacy Handover Guide
          </button>
        </div>

        {/* ── TAB 1: KEYNOTE SPEAKERS ── */}
        {activeTab === 'speakers' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-white">Manage Keynote Speakers</h2>
                <p className="text-xs text-white/60">Featured on the homepage coverflow and events archive.</p>
              </div>
              <button
                type="button"
                onClick={() => handleAddNew('speaker')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#C01E30]" /> Add New Speaker
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {speakers.map((spk, idx) => (
                <div
                  key={spk.id || idx}
                  className="p-4 rounded-xl border border-white/10 bg-white/5 flex flex-col justify-between hover:border-white/20 transition-all"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-black/50 shrink-0 border border-white/10">
                      {spk.image ? (
                        <img src={spk.image} alt={spk.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-white/40 font-medium">No Pic</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] text-[#C01E30] font-semibold line-clamp-1">
                          {spk.edition || 'Speaker'}
                        </span>
                        <span className="text-[11px] font-medium text-white/40 tabular-nums">#{idx + 1}</span>
                      </div>
                      <h3 className="text-sm font-bold text-white truncate">{spk.name}</h3>
                      <p className="text-xs text-white/70 truncate">{spk.organization}</p>
                      <p className="text-[11px] text-white/50 truncate">{spk.designation}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-[11px] text-white/45 truncate max-w-[150px]">{spk.image || 'none'}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingItem({ type: 'speaker', item: { ...spk }, index: idx })}
                        className="p-1.5 rounded hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                        title="Edit speaker"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete('speaker', idx)}
                        className="p-1.5 rounded hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                        title="Delete speaker"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 2: ANGEL INVESTORS & VCS ── */}
        {activeTab === 'investors' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-white">Manage Angel Investors &amp; VCs</h2>
                <p className="text-xs text-white/60">Featured in the 3D coverflow showcase on the homepage.</p>
              </div>
              <button
                type="button"
                onClick={() => handleAddNew('investor')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#C01E30]" /> Add New Investor
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {investors.map((inv, idx) => (
                <div
                  key={inv.id || idx}
                  className="p-4 rounded-xl border border-white/10 bg-white/5 flex flex-col justify-between hover:border-white/20 transition-all"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-black/50 shrink-0 border border-white/10">
                      {inv.image ? (
                        <img src={inv.image} alt={inv.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-white/40 font-medium">No Pic</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] text-[#C01E30] font-semibold line-clamp-1">
                          {inv.edition || 'PitchBiz Jury'}
                        </span>
                        <span className="text-[11px] font-medium text-white/40 tabular-nums">#{idx + 1}</span>
                      </div>
                      <h3 className="text-sm font-bold text-white truncate">{inv.name}</h3>
                      <p className="text-xs text-white/70 truncate">{inv.organization}</p>
                      <p className="text-[11px] text-white/50 truncate">{inv.designation}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-[11px] text-white/45 truncate max-w-[150px]">{inv.image || 'none'}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingItem({ type: 'investor', item: { ...inv }, index: idx })}
                        className="p-1.5 rounded hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                        title="Edit investor"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete('investor', idx)}
                        className="p-1.5 rounded hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                        title="Delete investor"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 3: E-SUMMIT SETTINGS ── */}
        {activeTab === 'summit' && (
          <div className="p-6 rounded-2xl border border-white/10 bg-white/5 max-w-3xl">
            <h2 className="text-lg font-bold text-white mb-2">E-Summit Conclave Display Information</h2>
            <p className="text-xs text-white/60 mb-6">
              Controls the flagship conclave section right below the hero on the homepage. As requested, dates can be kept unannounced or customized any time.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/75 mb-1">Conclave Title</label>
                <input
                  type="text"
                  value={summit.title}
                  onChange={(e) => setSummit({ ...summit, title: e.target.value })}
                  placeholder="E-Summit"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/75 mb-1">Subtitle / Tagline</label>
                <input
                  type="text"
                  value={summit.subtitle}
                  onChange={(e) => setSummit({ ...summit, subtitle: e.target.value })}
                  placeholder="The Most Awaited Event of EDC Acropolis"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-white/75 mb-1">Top Badge Label</label>
                  <input
                    type="text"
                    value={summit.badge}
                    onChange={(e) => setSummit({ ...summit, badge: e.target.value })}
                    placeholder="Flagship Annual Conclave · The Most Awaited Event"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/75 mb-1">Dates &amp; Schedule Status</label>
                  <input
                    type="text"
                    value={summit.datesText}
                    onChange={(e) => setSummit({ ...summit, datesText: e.target.value })}
                    placeholder="Dates to be Announced · Announcing Soon"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-white/75 mb-1">Venue</label>
                <input
                  type="text"
                  value={summit.venue}
                  onChange={(e) => setSummit({ ...summit, venue: e.target.value })}
                  placeholder="Acropolis Main Auditorium, Indore"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/75 mb-1">Overview Description</label>
                <textarea
                  rows={4}
                  value={summit.summary}
                  onChange={(e) => setSummit({ ...summit, summary: e.target.value })}
                  placeholder="Summary of E-Summit..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                />
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C01E30] hover:bg-[#a01827] text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
                >
                  <Save className="h-4 w-4" /> Save E-Summit Settings
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 4: IMAGE UPLOADER TOOL ── */}
        {activeTab === 'uploader' && (
          <div className="p-6 rounded-2xl border border-white/10 bg-white/5 max-w-2xl">
            <h2 className="text-lg font-bold text-white mb-2">Photo &amp; Image Uploader</h2>
            <p className="text-xs text-white/60 mb-6">
              Upload images directly from your phone or PC. The uploaded file is saved to <code className="text-[#C01E30]">/public/uploads/</code> and gives you a direct URL to copy into any speaker, investor, or event banner!
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-white/20 hover:border-[#C01E30]/60 rounded-xl p-8 text-center cursor-pointer transition-colors bg-black/20"
            >
              <Upload className="h-10 w-10 text-white/40 mx-auto mb-3" />
              <p className="text-sm font-semibold text-white">Click or drag an image here to upload</p>
              <p className="text-xs text-white/40 mt-1">Supports PNG, JPG, WebP, AVIF up to 10MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await handleFileUpload(f);
                  if (url) {
                    alert('Image uploaded successfully!\nURL: ' + url);
                  }
                }}
              />
            </div>
            {uploading && <p className="mt-3 text-xs text-[#C01E30] animate-pulse">Uploading image to server...</p>}
          </div>
        )}

        {/* ── TAB 5: LEGACY HANDOVER GUIDE ── */}
        {activeTab === 'guide' && (
          <div className="p-6 sm:p-8 rounded-2xl border border-white/10 bg-white/5 max-w-3xl prose prose-invert prose-sm">
            <h2 className="text-xl font-bold text-white mb-3">EDC Acropolis — Legacy Handover &amp; Content Maintenance</h2>
            <p className="text-sm text-white/70 leading-relaxed mb-4">
              This system is built so that anyone stepping into leadership or digital media at EDC Acropolis can manage the website completely independently, without needing coding skills or a developer.
            </p>

            <h3 className="text-base font-bold text-[#C01E30] mt-6 mb-2">1. Visual Management (Recommended)</h3>
            <ul className="text-xs text-white/70 space-y-2 list-disc pl-5">
              <li>Log into the Workspace (<code className="text-white">/workspace</code>) and open <strong>Site Content &amp; Legacy CMS</strong> (<code className="text-white">/workspace/content</code>).</li>
              <li>Use the <strong>Speakers</strong> or <strong>Investors</strong> tabs to edit names, titles, or upload new headshots with the one-click file picker.</li>
              <li>Update E-Summit dates, venue, or descriptions under <strong>E-Summit Conclave Settings</strong>.</li>
              <li>Click <strong>Save &amp; Publish Live</strong> to push changes immediately across the site.</li>
            </ul>

            <h3 className="text-base font-bold text-[#C01E30] mt-6 mb-2">2. Direct File Editing (Alternative)</h3>
            <ul className="text-xs text-white/70 space-y-2 list-disc pl-5">
              <li>All website content is backed by a single human-readable JSON file: <code className="text-white">frontend/src/data/siteContent.json</code>.</li>
              <li>If you are working directly in GitHub, simply edit this file, commit, and the website will automatically reflect your changes.</li>
              <li>Images can be placed in <code className="text-white">frontend/public/Past Speakers/</code> or <code className="text-white">frontend/public/Images/</code>.</li>
            </ul>
          </div>
        )}

        {/* ── EDIT MODAL DRAWER ── */}
        {editingItem && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-[#161619] border border-white/15 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold text-white">
                  Edit {editingItem.type === 'speaker' ? 'Keynote Speaker' : 'Angel Investor'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  aria-label="Close modal"
                  className="text-white/60 hover:text-white text-sm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editingItem.item.name}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: { ...editingItem.item, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1">Company / Organization</label>
                    <input
                      type="text"
                      value={editingItem.item.organization}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: { ...editingItem.item, organization: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1">Role / Designation</label>
                    <input
                      type="text"
                      value={editingItem.item.designation}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: { ...editingItem.item, designation: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1">Event Edition / Badge Tag</label>
                  <input
                    type="text"
                    value={editingItem.item.edition || ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: { ...editingItem.item, edition: e.target.value },
                      })
                    }
                    placeholder="e.g. TEDx Keynote, PitchBiz Lead Jury"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1">Photo Image URL or File</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editingItem.item.image || ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: { ...editingItem.item, image: e.target.value },
                        })
                      }
                      placeholder="/Past Speakers/..."
                      className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-[#C01E30]"
                    />
                    <label className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer flex items-center gap-1.5 transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      Browse
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImagePickerChange}
                      />
                    </label>
                  </div>
                  {uploading && <p className="text-[11px] text-[#C01E30] mt-1 animate-pulse">Uploading file...</p>}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-xs font-medium text-white/70 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveModal}
                  className="px-5 py-2 rounded-lg bg-[#C01E30] hover:bg-[#a01827] text-xs font-semibold text-white shadow-sm"
                >
                  Apply to List
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
    </WorkspaceAmbientShell>
  );
}
