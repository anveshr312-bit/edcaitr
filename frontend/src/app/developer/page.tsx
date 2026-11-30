'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import defaultSiteContent from '../../data/siteContent.json';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Globe,
  Image as ImageIcon,
  Key,
  Layers,
  Layout,
  Lock,
  LogOut,
  Maximize2,
  Mic,
  Minus,
  Monitor,
  MoveDown,
  MoveUp,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import Smooth3DSlideshow, { type Slide } from '../../components/ui/Smooth3DSlideshow';
import { GuestCoverflow } from '../../components/ui/GuestCoverflow';

type TabType = 'summit' | 'speakers' | 'investors' | 'gallery' | 'handover';
type ViewportType = 'desktop' | 'tablet' | 'mobile';

export default function DeveloperStudioPage() {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [devIdInput, setDevIdInput] = useState('');
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Studio content state
  const [content, setContent] = useState<any>(defaultSiteContent);
  const [activeTab, setActiveTab] = useState<TabType>('summit');
  const [viewport, setViewport] = useState<ViewportType>('desktop');
  const [selectedSpeakerIdx, setSelectedSpeakerIdx] = useState<number | null>(0);
  const [selectedInvestorIdx, setSelectedInvestorIdx] = useState<number | null>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);

  // Handover state
  const [newDevPassword, setNewDevPassword] = useState('');
  const [confirmDevPassword, setConfirmDevPassword] = useState('');
  const [handoverStatus, setHandoverStatus] = useState('');

  // Check auth on mount
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/developer/auth');
        if (res.ok) {
          setIsAuthenticated(true);
        } else {
          // Check localStorage session fallback
          const localToken = localStorage.getItem('edc_dev_token');
          if (localToken === 'edc_dev_session_secret') {
            setIsAuthenticated(true);
          } else {
            setIsAuthenticated(false);
          }
        }
      } catch {
        setIsAuthenticated(false);
      }
    }
    void checkAuth();

    // Fetch latest live content
    async function loadContent() {
      try {
        const res = await fetch('/api/content');
        if (res.ok) {
          const data = await res.json();
          setContent(data);
        }
      } catch {}
    }
    void loadContent();
  }, []);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Handle Developer Login
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          developerId: devIdInput,
          password: devPasswordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      localStorage.setItem('edc_dev_token', 'edc_dev_session_secret');
      setIsAuthenticated(true);
      showToast('Welcome to EDC Developer Studio!');
    } catch (err: any) {
      setAuthError(err.message || 'Login failed');
    } finally {
      setAuthBusy(false);
    }
  }

  // Handle Developer Logout
  async function handleLogout() {
    try {
      await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {}
    localStorage.removeItem('edc_dev_token');
    setIsAuthenticated(false);
  }

  // Handle Image Upload for Speakers / Investors / Summit
  async function handleImageUpload(
    file: File,
    onSuccess: (url: string) => void,
    fieldKey: string
  ) {
    setUploadingImage(fieldKey);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      onSuccess(data.url);
      showToast('Image uploaded and applied!');
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setUploadingImage(null);
    }
  }

  // Save changes to siteContent.json
  async function handlePublishLive() {
    setIsSaving(true);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      showToast('🎉 Live Website Updated Successfully!');
    } catch (err: any) {
      alert(`Error saving: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  // Speaker CRUD
  function addSpeaker() {
    const newSpk = {
      id: `speaker-${Date.now()}`,
      name: 'New Keynote Speaker',
      designation: 'Founder & CEO',
      organization: 'Tech Innovations',
      image: '/Past Speakers/Piyush Mishra.jpg',
      alt: 'Speaker Photo',
      edition: 'E-Summit',
      category: 'speaker',
      offsetY: 0,
    };
    const nextSpeakers = [newSpk, ...(content.speakers || [])];
    setContent({ ...content, speakers: nextSpeakers });
    setSelectedSpeakerIdx(0);
    showToast('New speaker added. Edit details below.');
  }

  function removeSpeaker(idx: number) {
    if (!confirm('Are you sure you want to remove this speaker?')) return;
    const nextSpeakers = [...(content.speakers || [])];
    nextSpeakers.splice(idx, 1);
    setContent({ ...content, speakers: nextSpeakers });
    setSelectedSpeakerIdx(nextSpeakers.length > 0 ? 0 : null);
    showToast('Speaker removed.');
  }

  function moveSpeaker(idx: number, dir: -1 | 1) {
    const list = [...(content.speakers || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const temp = list[idx];
    list[idx] = list[target];
    list[target] = temp;
    setContent({ ...content, speakers: list });
    setSelectedSpeakerIdx(target);
  }

  // Investor CRUD
  function addInvestor() {
    const newInv = {
      id: `investor-${Date.now()}`,
      name: 'New Angel Investor',
      designation: 'Managing Partner',
      organization: 'Venture Capital Partners',
      image: '/Past Speakers/Ankur-Goyal.jpg',
      category: 'investor',
    };
    const nextInvestors = [newInv, ...(content.investors || [])];
    setContent({ ...content, investors: nextInvestors });
    setSelectedInvestorIdx(0);
    showToast('New investor added.');
  }

  function removeInvestor(idx: number) {
    if (!confirm('Are you sure you want to remove this investor?')) return;
    const nextInvestors = [...(content.investors || [])];
    nextInvestors.splice(idx, 1);
    setContent({ ...content, investors: nextInvestors });
    setSelectedInvestorIdx(nextInvestors.length > 0 ? 0 : null);
    showToast('Investor removed.');
  }

  function moveInvestor(idx: number, dir: -1 | 1) {
    const list = [...(content.investors || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const temp = list[idx];
    list[idx] = list[target];
    list[target] = temp;
    setContent({ ...content, investors: list });
    setSelectedInvestorIdx(target);
  }

  // Handover Password Change
  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newDevPassword !== confirmDevPassword) {
      setHandoverStatus('Passwords do not match.');
      return;
    }
    try {
      const res = await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          password: devPasswordInput || 'edc@aitr#2026',
          newPassword: newDevPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setHandoverStatus('✅ Password updated! Share with next developer.');
      setNewDevPassword('');
      setConfirmDevPassword('');
    } catch (err: any) {
      setHandoverStatus(`❌ ${err.message}`);
    }
  }

  // Convert investors for 3D slideshow preview
  const investorSlides: Slide[] = useMemo(() => {
    return (content.investors || []).map((inv: any) => ({
      image: {
        src: inv.image || '',
        alt: `${inv.name} — ${inv.designation}`,
      },
      title: `${inv.name}\n${inv.organization} · ${inv.designation}`,
    }));
  }, [content.investors]);

  // Loading state
  if (isAuthenticated === null) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#0d0e12] text-white">
        <RefreshCw className="h-6 w-6 animate-spin text-[#C01E30]" />
      </div>
    );
  }

  // ─── LOGIN SCREEN FOR DEVELOPER / SUCCESSOR ───
  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#0d0e12] p-4 font-sans text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#15171e] p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C01E30]/20 border border-[#C01E30]/30 text-[#C01E30]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              EDC Developer Studio
            </h1>
            <p className="mt-1 text-xs text-gray-400">
              Legacy Transfer Portal · Visual Canva-Like Website Editing
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-300 mb-1">
                Developer ID / Email
              </label>
              <input
                type="text"
                value={devIdInput}
                onChange={(e) => setDevIdInput(e.target.value)}
                placeholder="developer@edc.acropolis.in"
                required
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-[#C01E30] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-300 mb-1">
                Developer Password
              </label>
              <input
                type="password"
                value={devPasswordInput}
                onChange={(e) => setDevPasswordInput(e.target.value)}
                placeholder="Enter password"
                required
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-[#C01E30] focus:outline-none"
              />
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-xl bg-[#C01E30] py-3.5 text-sm font-bold text-white transition-all hover:bg-[#a01828] disabled:opacity-50"
            >
              {authBusy ? 'Authenticating…' : 'Enter Canva Visual Studio →'}
            </button>

            {/* Quick Demo Pre-fill for Convenience */}
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setDevIdInput('developer@edc.acropolis.in');
                  setDevPasswordInput('edc@aitr#2026');
                }}
                className="text-xs text-gray-400 hover:text-white underline"
              >
                Auto-fill default legacy credentials (developer@edc.acropolis.in)
              </button>
            </div>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Public Website</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ─── CANVA VISUAL DEVELOPER STUDIO ───
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#0e0f14] text-white font-sans antialiased">
      {/* ── TOP CANVA NAVIGATION HEADER ── */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#161821] px-4">
        {/* Left: Branding & Status */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg bg-[#C01E30]/20 px-2.5 py-1 text-xs font-bold text-[#C01E30] hover:bg-[#C01E30]/30 transition-all"
            title="Exit to public website"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Public Site</span>
          </Link>
          <div className="h-4 w-px bg-white/20" />
          <div className="flex items-center gap-2">
            <span className="font-bold tracking-tight text-white text-sm">
              EDC Studio <span className="text-[#00c4cc] text-xs font-mono font-semibold">Canva UI</span>
            </span>
            <span className="hidden sm:inline-block rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/30">
              Live Preview
            </span>
          </div>
        </div>

        {/* Center: Device Viewport Switcher */}
        <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              viewport === 'desktop'
                ? 'bg-white/20 text-white shadow-xs'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport('tablet')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              viewport === 'tablet'
                ? 'bg-white/20 text-white shadow-xs'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Tablet className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Tablet</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              viewport === 'mobile'
                ? 'bg-white/20 text-white shadow-xs'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Mobile (375px)</span>
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-400 hover:text-white transition-all"
            title="Sign out of developer mode"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Sign Out</span>
          </button>

          <button
            type="button"
            onClick={() => void handlePublishLive()}
            disabled={isSaving}
            className="flex items-center gap-1.5 rounded-xl bg-[#C01E30] px-3.5 py-1.5 text-xs font-bold text-white shadow-md hover:bg-[#a01828] transition-all disabled:opacity-50"
          >
            {isSaving ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{isSaving ? 'Publishing…' : 'Publish Live'}</span>
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-50 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-2xl animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* ── WORKSPACE BODY: LEFT CANVA DOCK + CENTER LIVE CANVAS ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── LEFT DOCK (CANVA TABS & INSPECTOR) ── */}
        <div className="flex h-full w-full sm:w-[420px] shrink-0 flex-col border-r border-white/10 bg-[#14161f]">
          {/* Canva Tabs Switcher Strip */}
          <div className="flex border-b border-white/10 bg-[#10121a] px-2 py-1.5 overflow-x-auto scrollbar-none">
            {[
              { id: 'summit', label: 'E-Summit', icon: Layers },
              { id: 'speakers', label: 'Speakers (16)', icon: Mic },
              { id: 'investors', label: 'Investors (6)', icon: Users },
              { id: 'handover', label: 'Legacy / Key', icon: Key },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C01E30] text-white shadow-sm'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inspector Panel Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* ── 1. SUMMIT BANNER INSPECTOR ── */}
            {activeTab === 'summit' && (
              <div className="space-y-4">
                <div className="border-b border-white/10 pb-2">
                  <h3 className="text-sm font-bold text-white">E-Summit Branding & Banner</h3>
                  <p className="text-xs text-gray-400">
                    Edit title, tagline, dates, venue, and description without code.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Event Title
                  </label>
                  <input
                    type="text"
                    value={content.summit?.title || ''}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        summit: { ...content.summit, title: e.target.value },
                      })
                    }
                    placeholder="E-Summit"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-[#C01E30] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Subtitle / Tagline
                  </label>
                  <input
                    type="text"
                    value={content.summit?.subtitle || ''}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        summit: { ...content.summit, subtitle: e.target.value },
                      })
                    }
                    placeholder="The Most Awaited Event of EDC AITR"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-[#C01E30] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Dates Notice (No days / TBA as requested)
                  </label>
                  <input
                    type="text"
                    value={content.summit?.datesText || ''}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        summit: { ...content.summit, datesText: e.target.value },
                      })
                    }
                    placeholder="Dates to be Announced · Announcing Soon"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-[#C01E30] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={content.summit?.venue || ''}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        summit: { ...content.summit, venue: e.target.value },
                      })
                    }
                    placeholder="AITR Main Auditorium, Indore"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-[#C01E30] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Summary / Description
                  </label>
                  <textarea
                    rows={4}
                    value={content.summit?.summary || ''}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        summit: { ...content.summit, summary: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* ── 2. KEYNOTE SPEAKERS INSPECTOR ── */}
            {activeTab === 'speakers' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Keynote Speakers</h3>
                    <p className="text-xs text-gray-400">
                      {content.speakers?.length || 0} Keynote guests hosted
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addSpeaker}
                    className="flex items-center gap-1 rounded-lg bg-[#C01E30] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#a01828]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Speaker</span>
                  </button>
                </div>

                {/* Speaker Cards Carousel / Accordion List */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {(content.speakers || []).map((spk: any, idx: number) => {
                    const isSelected = selectedSpeakerIdx === idx;
                    return (
                      <div
                        key={spk.id || idx}
                        onClick={() => setSelectedSpeakerIdx(idx)}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[#00c4cc] bg-[#00c4cc]/10 shadow-sm'
                            : 'border-white/5 bg-black/20 hover:bg-black/40'
                        }`}
                      >
                        <img
                          src={spk.image}
                          alt={spk.name}
                          className="h-10 w-10 rounded-full object-cover border border-white/20 shrink-0"
                          onError={(e: any) => {
                            e.target.src = '/Past Speakers/Piyush Mishra.jpg';
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {spk.name}
                          </div>
                          <div className="text-[11px] text-gray-400 truncate">
                            {spk.organization}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSpeaker(idx, -1);
                            }}
                            className="p-1 text-gray-400 hover:text-white"
                            title="Move Up"
                          >
                            <MoveUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSpeaker(idx, 1);
                            }}
                            className="p-1 text-gray-400 hover:text-white"
                            title="Move Down"
                          >
                            <MoveDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSpeaker(idx);
                            }}
                            className="p-1 text-rose-400 hover:text-rose-300"
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Edit Form for Selected Speaker */}
                {selectedSpeakerIdx !== null && content.speakers?.[selectedSpeakerIdx] && (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-3">
                    <div className="text-xs font-bold text-[#00c4cc] uppercase tracking-wider">
                      Editing Speaker #{selectedSpeakerIdx + 1}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={content.speakers[selectedSpeakerIdx].name || ''}
                        onChange={(e) => {
                          const updated = [...content.speakers];
                          updated[selectedSpeakerIdx].name = e.target.value;
                          setContent({ ...content, speakers: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Designation / Role
                      </label>
                      <input
                        type="text"
                        value={content.speakers[selectedSpeakerIdx].designation || ''}
                        onChange={(e) => {
                          const updated = [...content.speakers];
                          updated[selectedSpeakerIdx].designation = e.target.value;
                          setContent({ ...content, speakers: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Company / Organization
                      </label>
                      <input
                        type="text"
                        value={content.speakers[selectedSpeakerIdx].organization || ''}
                        onChange={(e) => {
                          const updated = [...content.speakers];
                          updated[selectedSpeakerIdx].organization = e.target.value;
                          setContent({ ...content, speakers: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Photo Image URL or Upload
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={content.speakers[selectedSpeakerIdx].image || ''}
                          onChange={(e) => {
                            const updated = [...content.speakers];
                            updated[selectedSpeakerIdx].image = e.target.value;
                            setContent({ ...content, speakers: updated });
                          }}
                          className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                        />
                        <label className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer">
                          <Upload className="h-3 w-3" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                void handleImageUpload(
                                  f,
                                  (url) => {
                                    const updated = [...content.speakers];
                                    updated[selectedSpeakerIdx].image = url;
                                    setContent({ ...content, speakers: updated });
                                  },
                                  `spk_${selectedSpeakerIdx}`
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── 3. INVESTORS & VCS INSPECTOR ── */}
            {activeTab === 'investors' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Angel Investors & VCs</h3>
                    <p className="text-xs text-gray-400">
                      {content.investors?.length || 0} Investors rendered in 3D Coverflow
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addInvestor}
                    className="flex items-center gap-1 rounded-lg bg-[#C01E30] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#a01828]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Investor</span>
                  </button>
                </div>

                {/* Investors List */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {(content.investors || []).map((inv: any, idx: number) => {
                    const isSelected = selectedInvestorIdx === idx;
                    return (
                      <div
                        key={inv.id || idx}
                        onClick={() => setSelectedInvestorIdx(idx)}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[#00c4cc] bg-[#00c4cc]/10 shadow-sm'
                            : 'border-white/5 bg-black/20 hover:bg-black/40'
                        }`}
                      >
                        <img
                          src={inv.image}
                          alt={inv.name}
                          className="h-10 w-10 rounded-full object-cover border border-white/20 shrink-0"
                          onError={(e: any) => {
                            e.target.src = '/Past Speakers/Ankur-Goyal.jpg';
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {inv.name}
                          </div>
                          <div className="text-[11px] text-gray-400 truncate">
                            {inv.organization}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveInvestor(idx, -1);
                            }}
                            className="p-1 text-gray-400 hover:text-white"
                          >
                            <MoveUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveInvestor(idx, 1);
                            }}
                            className="p-1 text-gray-400 hover:text-white"
                          >
                            <MoveDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeInvestor(idx);
                            }}
                            className="p-1 text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Investor Edit Card */}
                {selectedInvestorIdx !== null && content.investors?.[selectedInvestorIdx] && (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-3">
                    <div className="text-xs font-bold text-[#00c4cc] uppercase tracking-wider">
                      Editing Investor #{selectedInvestorIdx + 1}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={content.investors[selectedInvestorIdx].name || ''}
                        onChange={(e) => {
                          const updated = [...content.investors];
                          updated[selectedInvestorIdx].name = e.target.value;
                          setContent({ ...content, investors: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Designation / Role
                      </label>
                      <input
                        type="text"
                        value={content.investors[selectedInvestorIdx].designation || ''}
                        onChange={(e) => {
                          const updated = [...content.investors];
                          updated[selectedInvestorIdx].designation = e.target.value;
                          setContent({ ...content, investors: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        VC Fund / Angel Network
                      </label>
                      <input
                        type="text"
                        value={content.investors[selectedInvestorIdx].organization || ''}
                        onChange={(e) => {
                          const updated = [...content.investors];
                          updated[selectedInvestorIdx].organization = e.target.value;
                          setContent({ ...content, investors: updated });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Photo Image URL or Upload
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={content.investors[selectedInvestorIdx].image || ''}
                          onChange={(e) => {
                            const updated = [...content.investors];
                            updated[selectedInvestorIdx].image = e.target.value;
                            setContent({ ...content, investors: updated });
                          }}
                          className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                        />
                        <label className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer">
                          <Upload className="h-3 w-3" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                void handleImageUpload(
                                  f,
                                  (url) => {
                                    const updated = [...content.investors];
                                    updated[selectedInvestorIdx].image = url;
                                    setContent({ ...content, investors: updated });
                                  },
                                  `inv_${selectedInvestorIdx}`
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── 4. LEGACY TRANSFER & HANDOVER ── */}
            {activeTab === 'handover' && (
              <div className="space-y-4">
                <div className="border-b border-white/10 pb-2">
                  <h3 className="text-sm font-bold text-white">Legacy Transfer &amp; Handover</h3>
                  <p className="text-xs text-gray-400">
                    Pass the website management rights to the next student developer without code.
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                    <Key className="h-4 w-4" />
                    <span>How to Hand Over Legacy</span>
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed">
                    Simply give your successor:
                    <br />
                    1. <strong>URL:</strong> <code className="bg-black/40 px-1 py-0.5 rounded text-emerald-300">/developer</code>
                    <br />
                    2. <strong>Developer ID:</strong> <code className="bg-black/40 px-1 py-0.5 rounded text-emerald-300">developer@edc.acropolis.in</code>
                    <br />
                    3. <strong>Your Developer Password</strong>
                  </p>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div className="text-xs font-bold text-gray-300">Update Developer Password</div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={newDevPassword}
                      onChange={(e) => setNewDevPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                      className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmDevPassword}
                      onChange={(e) => setConfirmDevPassword(e.target.value)}
                      placeholder="Re-type new password"
                      required
                      className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[#C01E30] focus:outline-none"
                    />
                  </div>

                  {handoverStatus && (
                    <div className="text-xs font-medium text-amber-300">{handoverStatus}</div>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#C01E30] py-2 text-xs font-bold text-white hover:bg-[#a01828]"
                  >
                    Save New Credentials
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* ── CENTER WORKSPACE: REAL-TIME CANVA CANVAS PREVIEW ── */}
        <div className="flex-1 overflow-y-auto bg-[#0a0b0e] p-4 md:p-8 flex items-start justify-center">
          <div
            className={`transition-all duration-300 shadow-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#fafafc] dark:bg-[#101011] text-[#030405] dark:text-[#f1f0ed] ${
              viewport === 'mobile'
                ? 'w-[375px] min-h-[720px] rounded-[36px] border-4 border-gray-700 my-4 shadow-2xl ring-12 ring-black/50'
                : viewport === 'tablet'
                ? 'w-[768px] min-h-[800px] my-4'
                : 'w-full max-w-5xl'
            }`}
          >
            {/* Mobile Device Status Bar Mockup */}
            {viewport === 'mobile' && (
              <div className="flex h-7 items-center justify-between bg-black px-6 text-[10px] text-gray-400 select-none">
                <span>9:41</span>
                <div className="h-3.5 w-16 rounded-full bg-gray-800" />
                <span>5G 100%</span>
              </div>
            )}

            {/* Live Render Content */}
            <div className="p-4 sm:p-8 space-y-12">
              {/* E-Summit Hero Banner Section Preview */}
              <section
                onClick={() => setActiveTab('summit')}
                className="relative group rounded-2xl border-2 border-transparent hover:border-[#00c4cc] p-6 transition-all cursor-pointer bg-gradient-to-br from-[#fafafc] to-[#f4f4f6] dark:from-[#171719] dark:to-[#202022] shadow-sm"
              >
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#00c4cc] text-black text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Palette className="h-3 w-3" />
                  <span>Click to Edit Summit in Canva</span>
                </div>

                <div className="inline-flex items-center gap-2 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-3 py-1 text-xs font-bold text-[#C01E30] mb-3">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{content.summit?.badge || 'Flagship Annual Conclave'}</span>
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#030405] dark:text-white">
                  {content.summit?.title || 'E-Summit'}
                </h2>

                <p className="mt-1 text-base sm:text-lg font-medium text-[#C01E30]">
                  {content.summit?.subtitle || 'The Most Awaited Event of EDC AITR'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-600 dark:text-gray-400">
                  <span className="rounded-lg bg-black/5 dark:bg-white/10 px-2.5 py-1">
                    📅 {content.summit?.datesText || 'Dates to be Announced'}
                  </span>
                  <span className="rounded-lg bg-black/5 dark:bg-white/10 px-2.5 py-1">
                    📍 {content.summit?.venue || 'AITR Main Auditorium, Indore'}
                  </span>
                </div>

                <p className="mt-4 text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed max-w-2xl">
                  {content.summit?.summary}
                </p>
              </section>

              {/* Keynote Speakers Section Preview */}
              <section
                onClick={() => setActiveTab('speakers')}
                className="relative group rounded-2xl border-2 border-transparent hover:border-[#00c4cc] p-4 transition-all cursor-pointer"
              >
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#00c4cc] text-black text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 z-10">
                  <Palette className="h-3 w-3" />
                  <span>Click to Edit Speakers ({content.speakers?.length})</span>
                </div>

                <div className="mb-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C01E30]">
                    Keynote Archive
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold">Guests We Hosted</h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(content.speakers || []).slice(0, 8).map((spk: any, i: number) => (
                    <div
                      key={spk.id || i}
                      className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1a1c24] p-3 text-center shadow-xs"
                    >
                      <img
                        src={spk.image}
                        alt={spk.name}
                        className="mx-auto h-16 w-16 rounded-full object-cover border border-black/10 mb-2"
                        onError={(e: any) => {
                          e.target.src = '/Past Speakers/Piyush Mishra.jpg';
                        }}
                      />
                      <div className="text-xs font-bold truncate">{spk.name}</div>
                      <div className="text-[10px] text-gray-500 truncate">{spk.organization}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Angel Investors & VCs 3D Slideshow Section Preview */}
              <section
                onClick={() => setActiveTab('investors')}
                className="relative group rounded-2xl border-2 border-transparent hover:border-[#00c4cc] p-4 transition-all cursor-pointer"
              >
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#00c4cc] text-black text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 z-10">
                  <Palette className="h-3 w-3" />
                  <span>Click to Edit Investors ({content.investors?.length})</span>
                </div>

                <div className="mb-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C01E30]">
                    Venture Partners
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold">Angel Investors &amp; VCs</h3>
                </div>

                <div className="h-72 w-full relative overflow-hidden rounded-xl bg-black/10 dark:bg-black/40">
                  <Smooth3DSlideshow
                    slides={investorSlides}
                    cardWidth={viewport === 'mobile' ? 240 : 320}
                    cardHeight={viewport === 'mobile' ? 260 : 260}
                    radius={4}
                    tilt={8}
                    sideTilt={5}
                    gap={5}
                    opacity={70}
                    showTitle={true}
                    titleColor="#ffffff"
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
