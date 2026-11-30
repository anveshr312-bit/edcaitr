'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import defaultSiteContent from '../../data/siteContent.json';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Grid,
  Hash,
  Image as ImageIcon,
  Key,
  Layers,
  Layout,
  Link as LinkIcon,
  Lock,
  LogOut,
  Maximize2,
  Mic,
  Minus,
  Monitor,
  Moon,
  MoveDown,
  MoveUp,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Tag,
  Target,
  Trash2,
  Upload,
  User,
  Users,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import Smooth3DSlideshow from '../../components/ui/Smooth3DSlideshow';
import { GuestCoverflow } from '../../components/ui/GuestCoverflow';

type ViewportType = 'desktop' | 'tablet' | 'mobile';
type ToolMode = 'inspect' | 'interact';
type ThemeMode = 'dark' | 'light';

export default function DeveloperStudioPage() {
  // ── Auth state ──
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [devIdInput, setDevIdInput] = useState('');
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // ── Studio content & UI state ──
  const [content, setContent] = useState<any>(defaultSiteContent);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string>('hero');
  const [toolMode, setToolMode] = useState<ToolMode>('inspect');
  const [viewport, setViewport] = useState<ViewportType>('desktop');
  const [canvasTheme, setCanvasTheme] = useState<ThemeMode>('dark');
  const [studioTheme, setStudioTheme] = useState<ThemeMode>('dark');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [searchFilter, setSearchFilter] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // ── Handover state ──
  const [currentDevPassword, setCurrentDevPassword] = useState('');
  const [newDevPassword, setNewDevPassword] = useState('');
  const [confirmDevPassword, setConfirmDevPassword] = useState('');
  const [handoverStatus, setHandoverStatus] = useState('');

  // ── Refs ──
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Check auth and load content on mount
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/developer/auth');
        if (res.ok) {
          setIsAuthenticated(true);
        } else {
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

    async function loadContent() {
      try {
        const res = await fetch('/api/content');
        if (res.ok) {
          const data = await res.json();
          setContent({ ...defaultSiteContent, ...data });
        }
      } catch {}
    }
    void loadContent();
  }, []);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Update deep content field safely
  function updateContent(updater: (prev: any) => any) {
    setContent((prev: any) => {
      const next = updater(prev);
      setHasUnsavedChanges(true);
      return { ...next };
    });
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

  // Handle Universal Image Upload
  async function handleImageUpload(file: File, onSuccess: (url: string) => void) {
    setUploadingField('active');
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
      setHasUnsavedChanges(true);
      showToast('Image uploaded and applied!');
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setUploadingField(null);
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
      setHasUnsavedChanges(false);
      showToast('🚀 Live Website Updated Successfully across all devices!');
    } catch (err: any) {
      alert(`Error saving: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  // Export JSON Backup
  function handleExportJson() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(content, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `edc-siteContent-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Configuration backup exported!');
  }

  // Import JSON Backup
  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        setContent(parsed);
        setHasUnsavedChanges(true);
        showToast('Configuration imported! Remember to Publish Live.');
      } catch (err: any) {
        alert('Invalid JSON file format: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // Reset to Factory Defaults
  function handleResetDefaults() {
    if (confirm('Are you sure you want to restore factory default site content? Any unsaved edits will be discarded.')) {
      setContent(defaultSiteContent);
      setHasUnsavedChanges(true);
      showToast('Restored factory defaults. Click Publish Live to confirm.');
    }
  }

  // Change Developer Password / Successor Handover
  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newDevPassword !== confirmDevPassword) {
      alert('New passwords do not match.');
      return;
    }
    setHandoverStatus('Updating...');
    try {
      const res = await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          password: currentDevPassword,
          newPassword: newDevPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');
      showToast('Developer password updated successfully!');
      setCurrentDevPassword('');
      setNewDevPassword('');
      setConfirmDevPassword('');
      setHandoverStatus('Success! Save new password securely.');
    } catch (err: any) {
      setHandoverStatus(`Error: ${err.message}`);
    }
  }

  // Helper: Open element inspector on canvas click in Inspect Mode
  function handleElementClick(key: string, e?: React.MouseEvent) {
    if (toolMode === 'inspect') {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      setSelectedKey(key);
    }
  }

  // Theme-adaptive classes for Studio Frame
  const isDarkStudio = studioTheme === 'dark';
  const isDarkCanvas = canvasTheme === 'dark';

  // ───────────────────────────────────────────────
  // LOGIN SCREEN
  // ───────────────────────────────────────────────
  if (isAuthenticated === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0e1015] text-white">
        <div className="flex items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-[#C01E30]" />
          <span className="text-sm font-semibold tracking-wider uppercase font-mono">
            Loading EDC Developer Studio…
          </span>
        </div>
      </div>
    );
  }

  if (isAuthenticated === false) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0c10] px-4 py-12 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12151c] p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C01E30]/20 border border-[#C01E30]/40 text-[#C01E30] shadow-inner mb-4">
              <Sparkles className="h-7 w-7" />
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 mb-2">
              Visual Editor · Dark &amp; Light Engine
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              EDC Developer Studio
            </h1>
            <p className="mt-2 text-xs text-neutral-400 leading-relaxed">
              Full visual control over every section, button, speaker, investor, role, and text on the entire website.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-8 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 uppercase tracking-wider mb-1.5">
                Developer ID / Role
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={devIdInput}
                  onChange={(e) => setDevIdInput(e.target.value)}
                  placeholder="developer@edc.acropolis.in or developer"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-neutral-500 focus:border-[#C01E30] focus:outline-none focus:ring-1 focus:ring-[#C01E30]"
                />
                <User className="absolute right-3.5 top-3.5 h-4 w-4 text-neutral-500 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 uppercase tracking-wider mb-1.5">
                Developer Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={devPasswordInput}
                  onChange={(e) => setDevPasswordInput(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-neutral-500 focus:border-[#C01E30] focus:outline-none focus:ring-1 focus:ring-[#C01E30]"
                />
                <Key className="absolute right-3.5 top-3.5 h-4 w-4 text-neutral-500 pointer-events-none" />
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-300">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-xl bg-[#C01E30] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#a01828] active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {authBusy ? 'Authenticating…' : 'Enter Developer Studio'}
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Public Website</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────
  // MAIN FIGMA & OPENPENCIL-GRADE DEVELOPER STUDIO
  // ───────────────────────────────────────────────
  return (
    <div
      className={`dev-studio flex h-screen w-screen flex-col overflow-hidden font-sans select-none ${
        isDarkStudio
          ? 'bg-[#0a0c10] text-[#e1e4ea]'
          : 'bg-[#f0f2f5] text-[#111318]'
      }`}
    >
      {/* ── 1. TOP APP BAR ── */}
      <header
        className={`flex h-14 shrink-0 items-center justify-between border-b px-3.5 z-30 transition-colors ${
          isDarkStudio
            ? 'bg-[#12151c] border-white/10 text-white'
            : 'bg-white border-neutral-200 text-neutral-900 shadow-xs'
        }`}
      >
        {/* Left: Brand & File State */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={`flex items-center gap-2 rounded-lg p-1.5 transition-colors ${
              isDarkStudio ? 'hover:bg-white/5' : 'hover:bg-neutral-100'
            }`}
            title="View Public Site"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#C01E30] text-white font-black text-xs shadow-xs">
              E
            </div>
            <div className="hidden sm:block">
              <span className="text-xs font-bold tracking-wide block leading-none">
                EDC Studio
              </span>
              <span className="text-[10px] font-mono text-emerald-500 block mt-0.5">
                Visual Editor
              </span>
            </div>
          </Link>

          <div
            className={`hidden md:flex items-center gap-2 border-l pl-3 ${
              isDarkStudio ? 'border-white/10' : 'border-neutral-200'
            }`}
          >
            <span className="text-[11px] font-mono opacity-60">siteContent.json</span>
            {hasUnsavedChanges ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                Unsaved Edits
              </span>
            ) : (
              <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                ✓ Synced
              </span>
            )}
          </div>
        </div>

        {/* Center: Tools, Viewport & Dual-Theme Controls */}
        <div className="flex items-center gap-2">
          {/* Tool Mode: Inspect (V) vs Interact (H) */}
          <div
            className={`flex rounded-lg p-0.5 border ${
              isDarkStudio
                ? 'bg-black/50 border-white/10'
                : 'bg-neutral-100 border-neutral-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setToolMode('inspect')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-all ${
                toolMode === 'inspect'
                  ? 'bg-cyan-500 text-black shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              title="Inspect & Click-to-Edit Mode (V)"
            >
              <Target className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Select &amp; Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode('interact')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-all ${
                toolMode === 'interact'
                  ? isDarkStudio
                    ? 'bg-white/20 text-white shadow-xs'
                    : 'bg-white text-black shadow-xs border border-neutral-300'
                  : 'opacity-70 hover:opacity-100'
              }`}
              title="Interactive Live Preview Mode (H)"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Interact</span>
            </button>
          </div>

          {/* Viewport Frame Toggle */}
          <div
            className={`flex rounded-lg p-0.5 border ${
              isDarkStudio
                ? 'bg-black/50 border-white/10'
                : 'bg-neutral-100 border-neutral-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`p-1.5 rounded-md transition-all ${
                viewport === 'desktop'
                  ? isDarkStudio ? 'bg-white/20 text-white' : 'bg-white text-black shadow-xs'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Desktop View (1200px)"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              className={`p-1.5 rounded-md transition-all ${
                viewport === 'tablet'
                  ? isDarkStudio ? 'bg-white/20 text-white' : 'bg-white text-black shadow-xs'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Tablet View (768px)"
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`p-1.5 rounded-md transition-all ${
                viewport === 'mobile'
                  ? isDarkStudio ? 'bg-white/20 text-white' : 'bg-white text-black shadow-xs'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Mobile View (375px)"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 🌟 CANVAS THEME TOGGLE (User's primary requirement: edit in both Dark & Light theme) */}
          <div
            className={`flex items-center rounded-lg p-0.5 border ${
              isDarkStudio
                ? 'bg-black/50 border-white/10'
                : 'bg-neutral-100 border-neutral-200'
            }`}
            title="Preview Canvas Theme (Test website in Light & Dark modes)"
          >
            <button
              type="button"
              onClick={() => setCanvasTheme('dark')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-all ${
                canvasTheme === 'dark'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'opacity-60 hover:opacity-100'
              }`}
            >
              <Moon className="h-3 w-3" />
              <span className="hidden md:inline">Dark Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasTheme('light')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-all ${
                canvasTheme === 'light'
                  ? 'bg-amber-400 text-black shadow-xs'
                  : 'opacity-60 hover:opacity-100'
              }`}
            >
              <Sun className="h-3 w-3" />
              <span className="hidden md:inline">Light Canvas</span>
            </button>
          </div>

          {/* Studio Shell Theme Toggle */}
          <button
            type="button"
            onClick={() => setStudioTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className={`p-1.5 rounded-lg border transition-all ${
              isDarkStudio
                ? 'border-white/10 bg-white/5 text-neutral-300 hover:text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:text-black shadow-xs'
            }`}
            title={`Switch Studio Shell to ${isDarkStudio ? 'Light' : 'Dark'} Mode`}
          >
            {isDarkStudio ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
          </button>

          {/* Zoom Segmented Controls */}
          <div
            className={`hidden lg:flex items-center rounded-lg border text-[11px] font-mono px-1 py-0.5 ${
              isDarkStudio
                ? 'bg-black/40 border-white/10 text-neutral-300'
                : 'bg-white border-neutral-200 text-neutral-700 shadow-xs'
            }`}
          >
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
              className="px-1.5 py-0.5 hover:opacity-100 opacity-60 font-bold"
            >
              -
            </button>
            <span className="px-1 font-semibold">{zoomLevel}%</span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
              className="px-1.5 py-0.5 hover:opacity-100 opacity-60 font-bold"
            >
              +
            </button>
          </div>
        </div>

        {/* Right: Publish, Handover & Actions */}
        <div className="flex items-center gap-2">
          {/* Quick Actions */}
          <button
            type="button"
            onClick={handleExportJson}
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              isDarkStudio
                ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 shadow-xs'
            }`}
            title="Download JSON Backup"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => jsonImportRef.current?.click()}
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              isDarkStudio
                ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 shadow-xs'
            }`}
            title="Import JSON Backup"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={jsonImportRef}
            type="file"
            accept=".json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setSelectedKey('handover')}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              selectedKey === 'handover'
                ? 'bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold'
                : isDarkStudio
                ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 shadow-xs'
            }`}
            title="Handover & Password"
          >
            <Key className="h-3.5 w-3.5 text-amber-500" />
            <span className="hidden md:inline">Handover</span>
          </button>

          {/* Primary Save Button */}
          <button
            type="button"
            onClick={handlePublishLive}
            disabled={isSaving}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-md transition-all active:scale-95 ${
              hasUnsavedChanges
                ? 'bg-[#C01E30] hover:bg-[#a01828] shadow-[0_0_16px_rgba(192,30,48,0.4)]'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isSaving ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{isSaving ? 'Publishing…' : 'Publish Live'}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-rose-500/20 hover:text-rose-500 transition-colors"
            title="Sign out of developer mode"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ── 2. THREE-PANE FIGMA WORKSPACE ── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── LEFT PANE: LAYERS & SECTION TREE (Figma Layer Hierarchy) ── */}
        <aside
          className={`w-64 sm:w-72 shrink-0 border-r flex flex-col z-20 transition-colors ${
            isDarkStudio
              ? 'bg-[#12151c] border-white/10'
              : 'bg-white border-neutral-200 shadow-xs'
          }`}
        >
          <div className={`p-3 border-b ${isDarkStudio ? 'border-white/10' : 'border-neutral-200'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-60 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-cyan-500" />
                <span>Layers &amp; Elements</span>
              </span>
              <span className="text-[10px] font-mono opacity-50">
                All Editable
              </span>
            </div>
            {/* Quick Filter */}
            <div className="relative">
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search buttons, roles, sections…"
                className={`w-full rounded-lg border px-2.5 py-1.5 pr-7 text-xs focus:outline-none ${
                  isDarkStudio
                    ? 'border-white/10 bg-black/40 text-white placeholder-neutral-500 focus:border-cyan-400'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-900 placeholder-neutral-400 focus:border-cyan-500'
                }`}
              />
              <Search className="absolute right-2 top-2 h-3.5 w-3.5 opacity-40 pointer-events-none" />
            </div>
          </div>

          {/* Hierarchy Tree Navigation */}
          <div className="flex-1 overflow-y-auto p-2 space-y-4 text-xs">
            {/* SECTION: HOME PAGE */}
            <div>
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-50">
                Home Page
              </div>
              <div className="space-y-0.5">
                {[
                  { id: 'hero', label: 'Hero Section & Buttons', count: '2 CTA', icon: Zap, iconColor: 'text-amber-500' },
                  { id: 'summit', label: 'E-Summit Conclave', count: 'Flagship', icon: Sparkles, iconColor: 'text-[#C01E30]' },
                  { id: 'speakers', label: 'Keynote Speakers', count: content.speakers?.length || 0, icon: Mic, iconColor: 'text-indigo-500' },
                  { id: 'investors', label: 'Angel Investors & VCs', count: content.investors?.length || 0, icon: Users, iconColor: 'text-emerald-500' },
                  { id: 'initiatives', label: 'Initiatives & Hackathons', count: content.initiatives?.length || 6, icon: Grid, iconColor: 'text-rose-500' },
                  { id: 'metrics', label: 'Audited Impact Numbers', count: content.metrics?.length || 6, icon: Hash, iconColor: 'text-purple-500' },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
                    const isSelected = selectedKey.startsWith(item.id);
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedKey(item.id)}
                        className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-all ${
                          isSelected
                            ? isDarkStudio
                              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30'
                              : 'bg-cyan-50 text-cyan-800 font-bold border border-cyan-300 shadow-xs'
                            : isDarkStudio
                            ? 'hover:bg-white/5 text-neutral-300'
                            : 'hover:bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <IconComponent className={`h-3.5 w-3.5 ${item.iconColor}`} />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-[10px] font-mono opacity-50">{item.count}</span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* SECTION: TEAM & ROLES */}
            <div>
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-50 flex items-center justify-between">
                <span>Team &amp; Roles</span>
                <span className="text-[9px] text-cyan-500 font-bold">Full Control</span>
              </div>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedKey('team')}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-all ${
                    selectedKey.startsWith('team')
                      ? isDarkStudio
                        ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30'
                        : 'bg-cyan-50 text-cyan-800 font-bold border border-cyan-300 shadow-xs'
                      : isDarkStudio
                      ? 'hover:bg-white/5 text-neutral-300'
                      : 'hover:bg-neutral-100 text-neutral-700'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Users className="h-3.5 w-3.5 text-emerald-500" />
                    <span>All Anchors, Leads &amp; Roles</span>
                  </span>
                  <span className="text-[10px] font-mono opacity-50">
                    {content.team?.length || 8}
                  </span>
                </button>
              </div>
            </div>

            {/* SECTION: GLOBAL BUTTONS & BANNER */}
            <div>
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-50">
                Global Buttons &amp; Banner
              </div>
              <div className="space-y-0.5">
                {[
                  { id: 'announcement', label: 'Top Announcement Marquee', icon: Sparkles, iconColor: 'text-amber-500' },
                  { id: 'globalCtas', label: 'Global Action Buttons', icon: Target, iconColor: 'text-cyan-500', count: '4 CTAs' },
                  { id: 'footer', label: 'Footer, Contact & Socials', icon: Phone, iconColor: 'text-blue-500' },
                  { id: 'theme', label: 'Theme Accents & Colors', icon: Palette, iconColor: 'text-fuchsia-500' },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
                    const isSelected = selectedKey === item.id;
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedKey(item.id)}
                        className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-all ${
                          isSelected
                            ? isDarkStudio
                              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30'
                              : 'bg-cyan-50 text-cyan-800 font-bold border border-cyan-300 shadow-xs'
                            : isDarkStudio
                            ? 'hover:bg-white/5 text-neutral-300'
                            : 'hover:bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <IconComponent className={`h-3.5 w-3.5 ${item.iconColor}`} />
                          <span>{item.label}</span>
                        </span>
                        {item.count && <span className="text-[10px] font-mono opacity-50">{item.count}</span>}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Quick Reset */}
            <div className={`pt-2 border-t ${isDarkStudio ? 'border-white/10' : 'border-neutral-200'}`}>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset to Factory Defaults</span>
              </button>
            </div>
          </div>
        </aside>

        {/* ── CENTER PANE: THE CANVAS (Live Interactive Preview Frame with DUAL THEME PREVIEW) ── */}
        <main
          ref={canvasRef}
          className={`flex-1 overflow-auto flex items-start justify-center p-4 sm:p-8 relative transition-colors ${
            isDarkStudio ? 'bg-[#07090e]' : 'bg-[#e5e7eb]'
          }`}
        >
          {/* Zoom & Viewport Wrapper */}
          <div
            style={{
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out, width 0.25s ease-out',
            }}
            className={`shadow-2xl rounded-2xl overflow-hidden border transition-all ${
              viewport === 'desktop'
                ? 'w-full max-w-[1240px]'
                : viewport === 'tablet'
                ? 'w-[768px]'
                : 'w-[375px]'
            } ${
              isDarkCanvas
                ? 'bg-[#0e1015] border-white/10 text-white'
                : 'bg-[#fafbfc] border-neutral-300 text-neutral-900 shadow-md'
            }`}
          >
            {/* Device Header Bar */}
            <div
              className={`flex items-center justify-between px-4 py-2 text-[11px] font-mono border-b ${
                isDarkCanvas
                  ? 'bg-[#12151c] border-white/10 text-neutral-400'
                  : 'bg-neutral-100 border-neutral-200 text-neutral-600'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 inline-block" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500 inline-block" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 inline-block" />
                <span className="ml-2 font-bold opacity-90">
                  edc-aitr.ac.in · {viewport.toUpperCase()} · {canvasTheme.toUpperCase()} PREVIEW
                </span>
              </div>
              <div className="flex items-center gap-2">
                {toolMode === 'inspect' && (
                  <span className="text-cyan-500 font-bold bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                    Inspect Tool: Click any element to edit
                  </span>
                )}
              </div>
            </div>

            {/* LIVE CANVAS MOCKUP - ADAPTS SEAMLESSLY TO BOTH DARK & LIGHT THEMES */}
            <div className="p-4 sm:p-8 space-y-12">
              {/* 1. TOP ANNOUNCEMENT BANNER */}
              {content.announcement?.enabled && (
                <div
                  onClick={(e) => handleElementClick('announcement', e)}
                  className={`group relative rounded-xl border p-2.5 text-center text-xs transition-all cursor-pointer ${
                    selectedKey === 'announcement'
                      ? 'border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/40'
                      : isDarkCanvas
                      ? 'border-amber-500/30 bg-amber-500/10 hover:border-cyan-400'
                      : 'border-amber-400 bg-amber-50 text-amber-900 hover:border-cyan-500'
                  }`}
                >
                  <span className="absolute -top-3 left-3 rounded bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                    Announcement Banner
                  </span>
                  <div
                    className={`flex items-center justify-center gap-2 font-semibold ${
                      isDarkCanvas ? 'text-amber-300' : 'text-amber-900'
                    }`}
                  >
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isDarkCanvas ? 'bg-amber-500/20' : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {content.announcement.badge || 'ANN'}
                    </span>
                    <span>{content.announcement.text}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              )}

              {/* 2. HERO SECTION */}
              <div
                onClick={(e) => handleElementClick('hero', e)}
                className={`group relative rounded-2xl border p-6 sm:p-10 text-center transition-all cursor-pointer ${
                  selectedKey.startsWith('hero')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Hero Section (Click to Edit)
                </span>

                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs mb-4 ${
                    isDarkCanvas
                      ? 'border-white/10 bg-white/5 text-neutral-300'
                      : 'border-neutral-200 bg-neutral-100 text-neutral-700'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C01E30]" />
                  <span>{content.hero?.eyebrow}</span>
                </div>

                <h1
                  className={`text-3xl sm:text-5xl font-extrabold tracking-tight max-w-3xl mx-auto leading-tight ${
                    isDarkCanvas ? 'text-white' : 'text-neutral-900'
                  }`}
                >
                  {content.hero?.headline}{' '}
                  <span className="text-[#C01E30]">{content.hero?.headlineAccent}</span>
                </h1>

                <p
                  className={`mt-4 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed ${
                    isDarkCanvas ? 'text-neutral-400' : 'text-neutral-600'
                  }`}
                >
                  {content.hero?.description}
                </p>

                {/* Hero Buttons (Clickable to edit buttons directly) */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <div
                    onClick={(e) => handleElementClick('hero.primaryBtn', e)}
                    className={`rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-all shadow-md ${
                      selectedKey === 'hero.primaryBtn'
                        ? 'ring-2 ring-cyan-500 bg-[#C01E30] text-white'
                        : 'bg-[#C01E30] text-white hover:ring-2 hover:ring-cyan-500'
                    }`}
                  >
                    {content.hero?.primaryBtn?.label || 'Explore Live Events'} →
                  </div>

                  <div
                    onClick={(e) => handleElementClick('hero.secondaryBtn', e)}
                    className={`rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                      selectedKey === 'hero.secondaryBtn'
                        ? 'ring-2 ring-cyan-500'
                        : 'hover:ring-2 hover:ring-cyan-500'
                    } ${
                      isDarkCanvas
                        ? 'border-white/20 bg-white/5 text-neutral-200'
                        : 'border-neutral-300 bg-white text-neutral-800 shadow-xs'
                    }`}
                  >
                    {content.hero?.secondaryBtn?.label || 'Sign In to Portal'}
                  </div>
                </div>
              </div>

              {/* 3. E-SUMMIT FLAGSHIP SECTION */}
              <div
                onClick={(e) => handleElementClick('summit', e)}
                className={`group relative rounded-2xl border p-6 sm:p-8 transition-all cursor-pointer ${
                  selectedKey.startsWith('summit')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  E-Summit Section
                </span>

                <div
                  className={`flex items-center justify-between border-b pb-3 mb-4 ${
                    isDarkCanvas ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#C01E30]">
                    {content.summit?.badge}
                  </span>
                  <span className="text-xs opacity-60">EDC AITR · Annual Conclave</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div>
                    <h2
                      className={`text-2xl sm:text-3xl font-extrabold ${
                        isDarkCanvas ? 'text-white' : 'text-neutral-900'
                      }`}
                    >
                      {content.summit?.title}
                    </h2>
                    <p
                      className={`text-sm font-semibold mt-1 ${
                        isDarkCanvas ? 'text-neutral-300' : 'text-neutral-700'
                      }`}
                    >
                      {content.summit?.subtitle}
                    </p>
                    <div className="mt-4 space-y-1 text-xs">
                      <div className="text-amber-500 font-semibold">
                        📅 {content.summit?.datesText}
                      </div>
                      <div className="opacity-70">
                        📍 {content.summit?.venue}
                      </div>
                    </div>
                  </div>

                  <div>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isDarkCanvas ? 'text-neutral-300' : 'text-neutral-600'
                      }`}
                    >
                      {content.summit?.summary}
                    </p>
                    <div
                      onClick={(e) => handleElementClick('summit.primaryBtn', e)}
                      className={`mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                        isDarkCanvas
                          ? 'bg-neutral-800 text-white hover:ring-2 hover:ring-cyan-400'
                          : 'bg-neutral-900 text-white hover:ring-2 hover:ring-cyan-500 shadow-xs'
                      }`}
                    >
                      <span>{content.summit?.primaryBtn?.label || 'View Conclave Details'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. KEYNOTE SPEAKERS ARCHIVE */}
              <div
                onClick={(e) => handleElementClick('speakers', e)}
                className={`group relative rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                  selectedKey.startsWith('speakers')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Keynote Speakers ({content.speakers?.length || 0})
                </span>

                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C01E30]">
                      Keynote Speakers Archive
                    </span>
                    <h3
                      className={`text-xl font-bold ${
                        isDarkCanvas ? 'text-white' : 'text-neutral-900'
                      }`}
                    >
                      Guests We Hosted
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs border ${
                      isDarkCanvas
                        ? 'bg-white/10 border-white/10 text-neutral-300'
                        : 'bg-neutral-100 border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {content.speakers?.length || 0} Speakers
                  </span>
                </div>

                <div
                  className={`overflow-hidden rounded-xl border p-3 ${
                    isDarkCanvas
                      ? 'border-white/10 bg-black/40'
                      : 'border-neutral-200 bg-neutral-100'
                  }`}
                >
                  <GuestCoverflow guests={(content.speakers || []).slice(0, 8)} />
                </div>
              </div>

              {/* 5. ANGEL INVESTORS & VCS */}
              <div
                onClick={(e) => handleElementClick('investors', e)}
                className={`group relative rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                  selectedKey.startsWith('investors')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Angel Investors &amp; VCs ({content.investors?.length || 0})
                </span>

                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C01E30]">
                      Venture Capital &amp; Angel Syndicates
                    </span>
                    <h3
                      className={`text-xl font-bold ${
                        isDarkCanvas ? 'text-white' : 'text-neutral-900'
                      }`}
                    >
                      Angel Investors &amp; VCs
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs border ${
                      isDarkCanvas
                        ? 'bg-white/10 border-white/10 text-neutral-300'
                        : 'bg-neutral-100 border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {content.investors?.length || 0} Investors
                  </span>
                </div>

                <div
                  className={`w-full h-[320px] relative flex items-center justify-center rounded-xl border overflow-hidden ${
                    isDarkCanvas
                      ? 'bg-black/40 border-white/10'
                      : 'bg-neutral-100 border-neutral-200'
                  }`}
                >
                  <Smooth3DSlideshow
                    slides={(content.investors || []).map((inv: any) => ({
                      image: { src: inv.image || '', alt: inv.name },
                      title: `${inv.name}\n${inv.organization} · ${inv.designation}`,
                    }))}
                    cardWidth={200}
                    cardHeight={240}
                    radius={4}
                    tilt={10}
                    sideTilt={6}
                    gap={6}
                    opacity={70}
                    showTitle={true}
                    titleColor={isDarkCanvas ? '#ffffff' : '#111318'}
                  />
                </div>
              </div>

              {/* 6. TEAM, ANCHORS & ROLES SECTION */}
              <div
                onClick={(e) => handleElementClick('team', e)}
                className={`group relative rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                  selectedKey.startsWith('team')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  EDC Anchors &amp; Roles ({content.team?.length || 0})
                </span>

                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C01E30]">
                      Leadership &amp; Execution Roles
                    </span>
                    <h3
                      className={`text-xl font-bold ${
                        isDarkCanvas ? 'text-white' : 'text-neutral-900'
                      }`}
                    >
                      EDC Anchors &amp; Core Team
                    </h3>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 text-emerald-500 px-3 py-1 text-xs font-bold border border-emerald-500/30">
                    {content.team?.length || 0} Configured Roles
                  </span>
                </div>

                {/* Team Cards Preview Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(content.team || []).map((member: any, idx: number) => (
                    <div
                      key={member.id || idx}
                      onClick={(e) => handleElementClick(`team.${idx}`, e)}
                      className={`rounded-xl border p-3 text-center transition-all ${
                        selectedKey === `team.${idx}`
                          ? 'border-cyan-500 bg-cyan-500/15 shadow-md'
                          : isDarkCanvas
                          ? 'border-white/10 bg-white/5 hover:border-cyan-400/50'
                          : 'border-neutral-200 bg-neutral-50 hover:border-cyan-500 shadow-xs'
                      }`}
                    >
                      <div className="h-14 w-14 rounded-full mx-auto mb-2 overflow-hidden bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-white/20 flex items-center justify-center">
                        {member.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={member.image}
                            alt={member.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6 opacity-40" />
                        )}
                      </div>
                      <h4
                        className={`text-xs font-bold truncate ${
                          isDarkCanvas ? 'text-white' : 'text-neutral-900'
                        }`}
                      >
                        {member.name}
                      </h4>
                      <p className="text-[10px] text-[#C01E30] font-semibold truncate">
                        {member.designation}
                      </p>
                      <span
                        className={`mt-1 inline-block text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isDarkCanvas ? 'bg-black/40 text-neutral-400' : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {member.role?.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 7. INITIATIVES & PROGRAMS */}
              <div
                onClick={(e) => handleElementClick('initiatives', e)}
                className={`group relative rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                  selectedKey.startsWith('initiatives')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Initiatives &amp; Programs ({content.initiatives?.length || 0})
                </span>

                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C01E30]">
                      Flagship Programs
                    </span>
                    <h3
                      className={`text-xl font-bold ${
                        isDarkCanvas ? 'text-white' : 'text-neutral-900'
                      }`}
                    >
                      Our Year-Round Initiatives
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs border ${
                      isDarkCanvas
                        ? 'bg-white/10 border-white/10 text-neutral-300'
                        : 'bg-neutral-100 border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {content.initiatives?.length || 0} Programs
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(content.initiatives || []).slice(0, 3).map((init: any, idx: number) => (
                    <div
                      key={init.code || idx}
                      onClick={(e) => handleElementClick(`initiatives.${idx}`, e)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        isDarkCanvas
                          ? 'border-white/10 bg-white/5 hover:border-cyan-400'
                          : 'border-neutral-200 bg-neutral-50 hover:border-cyan-500 shadow-xs'
                      }`}
                    >
                      <span className="text-[10px] font-mono font-bold text-[#C01E30]">
                        {init.code} · {init.cadence}
                      </span>
                      <h4
                        className={`text-xs font-bold mt-1 ${
                          isDarkCanvas ? 'text-white' : 'text-neutral-900'
                        }`}
                      >
                        {init.title}
                      </h4>
                      <p className="text-[11px] opacity-70 mt-1 line-clamp-2">
                        {init.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 8. AUDITED IMPACT NUMBERS */}
              <div
                onClick={(e) => handleElementClick('metrics', e)}
                className={`group relative rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                  selectedKey.startsWith('metrics')
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Impact Metrics &amp; Track Record
                </span>

                <div className="flex items-center justify-between mb-4">
                  <h3
                    className={`text-xl font-bold ${
                      isDarkCanvas ? 'text-white' : 'text-neutral-900'
                    }`}
                  >
                    Numbers That We Hit
                  </h3>
                  <span className="text-xs opacity-60">Audited Outcomes</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(content.metrics || []).map((m: any, idx: number) => (
                    <div
                      key={m.label || idx}
                      onClick={(e) => handleElementClick(`metrics.${idx}`, e)}
                      className={`rounded-xl border p-3 transition-colors ${
                        isDarkCanvas
                          ? 'border-white/10 bg-black/40 hover:border-cyan-400'
                          : 'border-neutral-200 bg-neutral-50 hover:border-cyan-500 shadow-xs'
                      }`}
                    >
                      <div className="text-xl font-extrabold text-[#C01E30]">{m.value}</div>
                      <div
                        className={`text-xs font-bold mt-0.5 ${
                          isDarkCanvas ? 'text-white' : 'text-neutral-900'
                        }`}
                      >
                        {m.label}
                      </div>
                      <div className="text-[10px] opacity-70 mt-1 line-clamp-1">{m.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 9. GLOBAL CTAS & FOOTER DESK */}
              <div
                onClick={(e) => handleElementClick('globalCtas', e)}
                className={`group relative rounded-2xl border p-6 text-center transition-all cursor-pointer ${
                  selectedKey === 'globalCtas' || selectedKey === 'footer'
                    ? 'border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/40'
                    : isDarkCanvas
                    ? 'border-white/5 hover:border-cyan-400/60'
                    : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                }`}
              >
                <span className="absolute -top-3 left-4 rounded bg-cyan-500 px-2 py-0.5 text-[9px] font-bold text-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                  Global Action Buttons &amp; Footer
                </span>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <span className="rounded-full bg-[#C01E30] px-4 py-2 text-xs font-bold text-white shadow">
                    {content.globalCtas?.joinEdc?.label || 'Apply to Join EDC'}
                  </span>
                  <span
                    className={`rounded-full border px-4 py-2 text-xs font-bold ${
                      isDarkCanvas
                        ? 'border-white/20 bg-white/5 text-white'
                        : 'border-neutral-300 bg-white text-neutral-800 shadow-xs'
                    }`}
                  >
                    {content.globalCtas?.partnerWithUs?.label || 'Request Partnership Deck'}
                  </span>
                  <span
                    className={`rounded-full border px-4 py-2 text-xs font-bold ${
                      isDarkCanvas
                        ? 'border-white/20 bg-white/5 text-white'
                        : 'border-neutral-300 bg-white text-neutral-800 shadow-xs'
                    }`}
                  >
                    {content.globalCtas?.contactDesk?.label || 'Submit Startup Brief'}
                  </span>
                </div>

                <div
                  className={`mt-6 pt-4 border-t flex flex-wrap items-center justify-between text-xs opacity-70 ${
                    isDarkCanvas ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <span>{content.footer?.email || 'edc@acropolis.in'}</span>
                  <span>{content.footer?.phone || '+91 731 473 0000'}</span>
                  <span className="truncate max-w-xs">{content.footer?.address}</span>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* ── RIGHT PANE: DEEP PROPERTY INSPECTOR (Figma-Style Inspector) ── */}
        <aside
          className={`w-80 sm:w-96 shrink-0 border-l flex flex-col z-20 overflow-y-auto transition-colors ${
            isDarkStudio
              ? 'bg-[#12151c] border-white/10'
              : 'bg-white border-neutral-200 shadow-xs'
          }`}
        >
          {/* Header of Inspector */}
          <div
            className={`p-3.5 border-b flex items-center justify-between ${
              isDarkStudio ? 'bg-[#161a24] border-white/10' : 'bg-neutral-100 border-neutral-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-500" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Properties Inspector
              </span>
            </div>
            <span className="text-[10px] font-mono text-cyan-500 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              {selectedKey}
            </span>
          </div>

          {/* INSPECTOR CONTROLS BASED ON SELECTION */}
          <div className="p-4 space-y-6 text-xs">
            {/* ── CASE 1: HERO SECTION OR HERO BUTTONS ── */}
            {selectedKey.startsWith('hero') && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span>Hero Section &amp; Buttons</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Top Eyebrow Badge
                  </label>
                  <input
                    type="text"
                    value={content.hero?.eyebrow || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, eyebrow: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Main Headline
                  </label>
                  <input
                    type="text"
                    value={content.hero?.headline || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, headline: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Headline Accent Word (Red text)
                  </label>
                  <input
                    type="text"
                    value={content.hero?.headlineAccent || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, headlineAccent: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 text-[#C01E30] font-bold focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 focus:border-cyan-400'
                        : 'border-neutral-300 bg-white focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Narrative Pitch / Description
                  </label>
                  <textarea
                    rows={4}
                    value={content.hero?.description || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, description: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none leading-relaxed ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                {/* Primary Button Controls */}
                <div
                  className={`rounded-xl border p-3 space-y-3 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span>Primary Action Button</span>
                    <span className="text-[10px] text-cyan-500">#hero-btn-1</span>
                  </div>
                  <div>
                    <label className="block text-[10px] opacity-60 uppercase mb-1">
                      Button Label
                    </label>
                    <input
                      type="text"
                      value={content.hero?.primaryBtn?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          hero: {
                            ...prev.hero,
                            primaryBtn: { ...prev.hero?.primaryBtn, label: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/50 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] opacity-60 uppercase mb-1">
                      Button Link / Destination
                    </label>
                    <input
                      type="text"
                      value={content.hero?.primaryBtn?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          hero: {
                            ...prev.hero,
                            primaryBtn: { ...prev.hero?.primaryBtn, link: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-[11px] focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/50 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Secondary Button Controls */}
                <div
                  className={`rounded-xl border p-3 space-y-3 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span>Secondary Action Button</span>
                    <span className="text-[10px] text-cyan-500">#hero-btn-2</span>
                  </div>
                  <div>
                    <label className="block text-[10px] opacity-60 uppercase mb-1">
                      Button Label
                    </label>
                    <input
                      type="text"
                      value={content.hero?.secondaryBtn?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          hero: {
                            ...prev.hero,
                            secondaryBtn: { ...prev.hero?.secondaryBtn, label: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/50 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] opacity-60 uppercase mb-1">
                      Button Link / Destination
                    </label>
                    <input
                      type="text"
                      value={content.hero?.secondaryBtn?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          hero: {
                            ...prev.hero,
                            secondaryBtn: { ...prev.hero?.secondaryBtn, link: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-[11px] focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/50 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── CASE 2: E-SUMMIT FLAGSHIP CONCLAVE ── */}
            {selectedKey.startsWith('summit') && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Sparkles className="h-4 w-4 text-[#C01E30]" />
                  <span>E-Summit Conclave</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Event Title
                  </label>
                  <input
                    type="text"
                    value={content.summit?.title || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, title: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={content.summit?.subtitle || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, subtitle: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Top Badge Text
                  </label>
                  <input
                    type="text"
                    value={content.summit?.badge || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, badge: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Dates Notice (No fixed dates)
                  </label>
                  <input
                    type="text"
                    value={content.summit?.datesText || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, datesText: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 text-amber-500 font-semibold focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 focus:border-cyan-400'
                        : 'border-neutral-300 bg-white focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={content.summit?.venue || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, venue: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Conclave Summary
                  </label>
                  <textarea
                    rows={4}
                    value={content.summit?.summary || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        summit: { ...prev.summit, summary: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none leading-relaxed ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Button Label &amp; Link
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Button Label"
                      value={content.summit?.primaryBtn?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          summit: {
                            ...prev.summit,
                            primaryBtn: { ...prev.summit?.primaryBtn, label: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-3 py-2 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Destination Link"
                      value={content.summit?.primaryBtn?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          summit: {
                            ...prev.summit,
                            primaryBtn: { ...prev.summit?.primaryBtn, link: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── CASE 3: TEAM, ANCHORS & ROLES ── */}
            {selectedKey.startsWith('team') && (
              <div className="space-y-4">
                <div
                  className={`flex items-center justify-between border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Users className="h-4 w-4 text-emerald-500" />
                    <span>Team Anchors &amp; Roles</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newMember = {
                        id: `team-${Date.now()}`,
                        name: 'New Team Lead',
                        role: 'core_team',
                        designation: 'Head of Department',
                        domain: 'Operational Domain',
                        bio: 'Coordinating student teams and flagship conclave execution.',
                        image: '',
                        linkedin: 'https://linkedin.com',
                        email: 'edc@acropolis.in',
                      };
                      updateContent((prev) => ({
                        ...prev,
                        team: [newMember, ...(prev.team || [])],
                      }));
                      setSelectedKey('team.0');
                      showToast('New team role created! Edit details below.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 shadow-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Role</span>
                  </button>
                </div>

                {/* Team member selector pills */}
                <div
                  className={`flex gap-1.5 overflow-x-auto pb-2 border-b ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  {(content.team || []).map((m: any, idx: number) => (
                    <button
                      key={m.id || idx}
                      type="button"
                      onClick={() => setSelectedKey(`team.${idx}`)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        selectedKey === `team.${idx}`
                          ? 'bg-cyan-500 text-black shadow-xs'
                          : isDarkStudio
                          ? 'bg-white/5 text-neutral-300 hover:bg-white/10'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {m.name || `Member ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {/* Active Member Properties */}
                {(() => {
                  const idxStr = selectedKey.split('.')[1];
                  const currentIdx = idxStr ? parseInt(idxStr, 10) : 0;
                  const member = content.team?.[currentIdx] || content.team?.[0];
                  if (!member) return <p className="opacity-60">No member selected.</p>;

                  return (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Editing Role #{currentIdx + 1}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (currentIdx > 0) {
                                updateContent((prev) => {
                                  const list = [...(prev.team || [])];
                                  const temp = list[currentIdx];
                                  list[currentIdx] = list[currentIdx - 1];
                                  list[currentIdx - 1] = temp;
                                  return { ...prev, team: list };
                                });
                                setSelectedKey(`team.${currentIdx - 1}`);
                              }
                            }}
                            disabled={currentIdx === 0}
                            className={`p-1 rounded disabled:opacity-30 ${
                              isDarkStudio ? 'bg-white/5 hover:bg-white/10' : 'bg-neutral-100 hover:bg-neutral-200'
                            }`}
                            title="Move Up"
                          >
                            <MoveUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (currentIdx < (content.team?.length || 0) - 1) {
                                updateContent((prev) => {
                                  const list = [...(prev.team || [])];
                                  const temp = list[currentIdx];
                                  list[currentIdx] = list[currentIdx + 1];
                                  list[currentIdx + 1] = temp;
                                  return { ...prev, team: list };
                                });
                                setSelectedKey(`team.${currentIdx + 1}`);
                              }
                            }}
                            disabled={currentIdx >= (content.team?.length || 0) - 1}
                            className={`p-1 rounded disabled:opacity-30 ${
                              isDarkStudio ? 'bg-white/5 hover:bg-white/10' : 'bg-neutral-100 hover:bg-neutral-200'
                            }`}
                            title="Move Down"
                          >
                            <MoveDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete role for ${member.name}?`)) {
                                updateContent((prev) => {
                                  const list = [...(prev.team || [])];
                                  list.splice(currentIdx, 1);
                                  return { ...prev, team: list };
                                });
                                setSelectedKey('team.0');
                                showToast('Role deleted.');
                              }
                            }}
                            className="p-1 rounded bg-rose-500/20 text-rose-500 hover:bg-rose-500/30"
                            title="Delete this role"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Photo preview and upload */}
                      <div
                        className={`flex items-center gap-3 rounded-xl border p-3 ${
                          isDarkStudio ? 'border-white/10 bg-black/40' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                        }`}
                      >
                        <div className="h-16 w-16 rounded-xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 border shrink-0 flex items-center justify-center">
                          {member.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.image}
                              alt={member.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <User className="h-8 w-8 opacity-40" />
                          )}
                        </div>
                        <div className="space-y-1.5 flex-1">
                          <label className="block text-[10px] opacity-60 uppercase font-bold">
                            Profile Picture
                          </label>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 shadow-xs"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload Photo</span>
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void handleImageUpload(file, (url) => {
                                  updateContent((prev) => {
                                    const list = [...(prev.team || [])];
                                    list[currentIdx] = { ...list[currentIdx], image: url };
                                    return { ...prev, team: list };
                                  });
                                });
                              }
                            }}
                            className="hidden"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={member.name || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.team || [])];
                              list[currentIdx] = { ...list[currentIdx], name: e.target.value };
                              return { ...prev, team: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Official Designation
                          </label>
                          <input
                            type="text"
                            value={member.designation || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.team || [])];
                                list[currentIdx] = { ...list[currentIdx], designation: e.target.value };
                                return { ...prev, team: list };
                              })
                            }
                            className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Role Tier
                          </label>
                          <select
                            value={member.role || 'core_team'}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.team || [])];
                                list[currentIdx] = { ...list[currentIdx], role: e.target.value };
                                return { ...prev, team: list };
                              })
                            }
                            className={`w-full rounded-lg border px-2 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          >
                            <option value="director">Directorate</option>
                            <option value="advisor">Faculty Advisor</option>
                            <option value="core_team">Core Team / Lead</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Domain / Department
                        </label>
                        <input
                          type="text"
                          value={member.domain || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.team || [])];
                              list[currentIdx] = { ...list[currentIdx], domain: e.target.value };
                              return { ...prev, team: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Bio / Responsibilities
                        </label>
                        <textarea
                          rows={3}
                          value={member.bio || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.team || [])];
                              list[currentIdx] = { ...list[currentIdx], bio: e.target.value };
                              return { ...prev, team: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            LinkedIn URL
                          </label>
                          <input
                            type="text"
                            value={member.linkedin || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.team || [])];
                                list[currentIdx] = { ...list[currentIdx], linkedin: e.target.value };
                                return { ...prev, team: list };
                              })
                            }
                            className={`w-full rounded-lg border px-2 py-1.5 font-mono text-[11px] focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Email
                          </label>
                          <input
                            type="email"
                            value={member.email || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.team || [])];
                                list[currentIdx] = { ...list[currentIdx], email: e.target.value };
                                return { ...prev, team: list };
                              })
                            }
                            className={`w-full rounded-lg border px-2 py-1.5 font-mono text-[11px] focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ── CASE 4: SPEAKERS ARCHIVE ── */}
            {selectedKey.startsWith('speakers') && (
              <div className="space-y-4">
                <div
                  className={`flex items-center justify-between border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Mic className="h-4 w-4 text-indigo-500" />
                    <span>Keynote Speakers</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newSpk = {
                        id: `speaker-${Date.now()}`,
                        name: 'New Keynote Speaker',
                        designation: 'Founder & CEO',
                        organization: 'Company Name',
                        image: '/Past Speakers/Piyush Mishra.jpg',
                        alt: 'Speaker Photo',
                        edition: 'E-Summit',
                        category: 'speaker',
                        offsetY: 0,
                      };
                      updateContent((prev) => ({
                        ...prev,
                        speakers: [newSpk, ...(prev.speakers || [])],
                      }));
                      setSelectedKey('speakers.0');
                      showToast('New speaker added!');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-500 shadow-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Speaker</span>
                  </button>
                </div>

                {/* Speaker Selector Pills */}
                <div
                  className={`flex gap-1.5 overflow-x-auto pb-2 border-b ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  {(content.speakers || []).map((s: any, idx: number) => (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={() => setSelectedKey(`speakers.${idx}`)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        selectedKey === `speakers.${idx}`
                          ? 'bg-cyan-500 text-black shadow-xs'
                          : isDarkStudio
                          ? 'bg-white/5 text-neutral-300 hover:bg-white/10'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {s.name || `Speaker ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {/* Speaker Properties */}
                {(() => {
                  const idxStr = selectedKey.split('.')[1];
                  const currentIdx = idxStr ? parseInt(idxStr, 10) : 0;
                  const speaker = content.speakers?.[currentIdx] || content.speakers?.[0];
                  if (!speaker) return <p className="opacity-60">No speaker selected.</p>;

                  return (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Speaker #{currentIdx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Remove ${speaker.name}?`)) {
                              updateContent((prev) => {
                                const list = [...(prev.speakers || [])];
                                list.splice(currentIdx, 1);
                                return { ...prev, speakers: list };
                              });
                              setSelectedKey('speakers.0');
                              showToast('Speaker removed.');
                            }
                          }}
                          className="p-1 rounded bg-rose-500/20 text-rose-500 hover:bg-rose-500/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Speaker Name
                        </label>
                        <input
                          type="text"
                          value={speaker.name || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.speakers || [])];
                              list[currentIdx] = { ...list[currentIdx], name: e.target.value };
                              return { ...prev, speakers: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Designation
                          </label>
                          <input
                            type="text"
                            value={speaker.designation || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.speakers || [])];
                                list[currentIdx] = { ...list[currentIdx], designation: e.target.value };
                                return { ...prev, speakers: list };
                              })
                            }
                            className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Organization
                          </label>
                          <input
                            type="text"
                            value={speaker.organization || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.speakers || [])];
                                list[currentIdx] = { ...list[currentIdx], organization: e.target.value };
                                return { ...prev, speakers: list };
                              })
                            }
                            className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Photo URL & Offset */}
                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Image Source / URL
                        </label>
                        <input
                          type="text"
                          value={speaker.image || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.speakers || [])];
                              list[currentIdx] = { ...list[currentIdx], image: e.target.value };
                              return { ...prev, speakers: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] opacity-60 mb-1">
                          <span>Vertical Face Offset</span>
                          <span className="font-mono text-cyan-500">{speaker.offsetY || 0}px</span>
                        </div>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          value={speaker.offsetY || 0}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.speakers || [])];
                              list[currentIdx] = {
                                ...list[currentIdx],
                                offsetY: parseInt(e.target.value, 10),
                              };
                              return { ...prev, speakers: list };
                            })
                          }
                          className="w-full accent-cyan-500"
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ── CASE 5: ANGEL INVESTORS & VCS ── */}
            {selectedKey.startsWith('investors') && (
              <div className="space-y-4">
                <div
                  className={`flex items-center justify-between border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Users className="h-4 w-4 text-emerald-500" />
                    <span>Angel Investors &amp; VCs</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newInv = {
                        id: `investor-${Date.now()}`,
                        name: 'New Angel Investor',
                        designation: 'Managing Partner',
                        organization: 'Venture Capital',
                        image: '/Past Speakers/Mahavir Pratap Sharma.jpg',
                        category: 'investor',
                        edition: 'PitchBiz',
                        offsetY: 0,
                      };
                      updateContent((prev) => ({
                        ...prev,
                        investors: [newInv, ...(prev.investors || [])],
                      }));
                      setSelectedKey('investors.0');
                      showToast('New investor added!');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 shadow-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Investor</span>
                  </button>
                </div>

                {/* Investor Selector Pills */}
                <div
                  className={`flex gap-1.5 overflow-x-auto pb-2 border-b ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  {(content.investors || []).map((inv: any, idx: number) => (
                    <button
                      key={inv.id || idx}
                      type="button"
                      onClick={() => setSelectedKey(`investors.${idx}`)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        selectedKey === `investors.${idx}`
                          ? 'bg-cyan-500 text-black shadow-xs'
                          : isDarkStudio
                          ? 'bg-white/5 text-neutral-300 hover:bg-white/10'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {inv.name || `Investor ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {/* Investor Properties */}
                {(() => {
                  const idxStr = selectedKey.split('.')[1];
                  const currentIdx = idxStr ? parseInt(idxStr, 10) : 0;
                  const inv = content.investors?.[currentIdx] || content.investors?.[0];
                  if (!inv) return <p className="opacity-60">No investor selected.</p>;

                  return (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Investor #{currentIdx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Remove ${inv.name}?`)) {
                              updateContent((prev) => {
                                const list = [...(prev.investors || [])];
                                list.splice(currentIdx, 1);
                                return { ...prev, investors: list };
                              });
                              setSelectedKey('investors.0');
                              showToast('Investor removed.');
                            }
                          }}
                          className="p-1 rounded bg-rose-500/20 text-rose-500 hover:bg-rose-500/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Investor Name
                        </label>
                        <input
                          type="text"
                          value={inv.name || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.investors || [])];
                              list[currentIdx] = { ...list[currentIdx], name: e.target.value };
                              return { ...prev, investors: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Designation
                          </label>
                          <input
                            type="text"
                            value={inv.designation || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.investors || [])];
                                list[currentIdx] = { ...list[currentIdx], designation: e.target.value };
                                return { ...prev, investors: list };
                              })
                            }
                            className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                            Venture Fund / Network
                          </label>
                          <input
                            type="text"
                            value={inv.organization || ''}
                            onChange={(e) =>
                              updateContent((prev) => {
                                const list = [...(prev.investors || [])];
                                list[currentIdx] = { ...list[currentIdx], organization: e.target.value };
                                return { ...prev, investors: list };
                              })
                            }
                            className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                              isDarkStudio
                                ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                                : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                            }`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                          Image Source / URL
                        </label>
                        <input
                          type="text"
                          value={inv.image || ''}
                          onChange={(e) =>
                            updateContent((prev) => {
                              const list = [...(prev.investors || [])];
                              list[currentIdx] = { ...list[currentIdx], image: e.target.value };
                              return { ...prev, investors: list };
                            })
                          }
                          className={`w-full rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                            isDarkStudio
                              ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                              : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ── CASE 6: GLOBAL BUTTONS & CTAS ── */}
            {selectedKey === 'globalCtas' && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Target className="h-4 w-4 text-cyan-500" />
                  <span>Global Call-To-Action Buttons</span>
                </div>

                {/* Join EDC CTA */}
                <div
                  className={`rounded-xl border p-3 space-y-2 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <span className="text-xs font-bold block">Button 1: Apply to Join EDC</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      value={content.globalCtas?.joinEdc?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            joinEdc: { ...prev.globalCtas?.joinEdc, label: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Link"
                      value={content.globalCtas?.joinEdc?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            joinEdc: { ...prev.globalCtas?.joinEdc, link: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                  </div>
                </div>

                {/* Partner With Us CTA */}
                <div
                  className={`rounded-xl border p-3 space-y-2 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <span className="text-xs font-bold block">Button 2: Partner With Us</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      value={content.globalCtas?.partnerWithUs?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            partnerWithUs: { ...prev.globalCtas?.partnerWithUs, label: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Link"
                      value={content.globalCtas?.partnerWithUs?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            partnerWithUs: { ...prev.globalCtas?.partnerWithUs, link: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                  </div>
                </div>

                {/* Contact Desk CTA */}
                <div
                  className={`rounded-xl border p-3 space-y-2 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <span className="text-xs font-bold block">Button 3: Contact Desk</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      value={content.globalCtas?.contactDesk?.label || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            contactDesk: { ...prev.globalCtas?.contactDesk, label: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Link"
                      value={content.globalCtas?.contactDesk?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          globalCtas: {
                            ...prev.globalCtas,
                            contactDesk: { ...prev.globalCtas?.contactDesk, link: e.target.value },
                          },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] focus:outline-none ${
                        isDarkStudio ? 'border-white/10 bg-black/50 text-white' : 'border-neutral-300 bg-white text-neutral-900'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── CASE 7: ANNOUNCEMENT MARQUEE ── */}
            {selectedKey === 'announcement' && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>Top Announcement Marquee</span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-xl border p-3 ${
                    isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-200 bg-neutral-50 shadow-xs'
                  }`}
                >
                  <span className="text-xs font-semibold">Enable Announcement Bar</span>
                  <input
                    type="checkbox"
                    checked={Boolean(content.announcement?.enabled)}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        announcement: { ...prev.announcement, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Badge Tag (e.g. CONCLAVE)
                  </label>
                  <input
                    type="text"
                    value={content.announcement?.badge || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        announcement: { ...prev.announcement, badge: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Announcement Message
                  </label>
                  <textarea
                    rows={3}
                    value={content.announcement?.text || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        announcement: { ...prev.announcement, text: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Target Link / Destination
                  </label>
                  <input
                    type="text"
                    value={content.announcement?.link || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        announcement: { ...prev.announcement, link: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* ── CASE 8: FOOTER, CONTACT & SOCIALS ── */}
            {selectedKey === 'footer' && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Phone className="h-4 w-4 text-blue-500" />
                  <span>Footer &amp; Contact Desk</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={content.footer?.email || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, email: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Official Phone
                  </label>
                  <input
                    type="text"
                    value={content.footer?.phone || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, phone: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Campus Address
                  </label>
                  <textarea
                    rows={2}
                    value={content.footer?.address || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, address: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Instagram Handle / URL
                  </label>
                  <input
                    type="text"
                    value={content.footer?.instagram || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, instagram: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="text"
                    value={content.footer?.linkedin || ''}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, linkedin: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* ── CASE 9: THEME & BRAND ACCENTS ── */}
            {selectedKey === 'theme' && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Palette className="h-4 w-4 text-fuchsia-500" />
                  <span>Theme &amp; Brand Accent</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-1">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={content.theme?.brandName || 'EDC AITR'}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, brandName: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-bold focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold opacity-60 uppercase mb-2">
                    Primary Accent Color
                  </label>
                  <div className="flex items-center gap-2 mb-3">
                    {['#C01E30', '#D97706', '#10B981', '#6366F1', '#EC4899', '#3B82F6'].map(
                      (color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            updateContent((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, accentColor: color },
                            }))
                          }
                          style={{ backgroundColor: color }}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            content.theme?.accentColor === color
                              ? 'border-white scale-110 shadow-lg'
                              : 'border-transparent hover:scale-105'
                          }`}
                        />
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={content.theme?.accentColor || '#C01E30'}
                    onChange={(e) =>
                      updateContent((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, accentColor: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-2 font-mono focus:outline-none ${
                      isDarkStudio
                        ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                        : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* ── CASE 10: SUCCESSOR HANDOVER & PASSWORD TRANSFER ── */}
            {selectedKey === 'handover' && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-2 font-bold text-sm border-b pb-2 ${
                    isDarkStudio ? 'border-white/10' : 'border-neutral-200'
                  }`}
                >
                  <Key className="h-4 w-4 text-amber-500" />
                  <span>Successor Handover &amp; Password</span>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500 leading-relaxed">
                  <strong>Legacy Transfer:</strong> To hand over full site-editing control to the next tenure developer or junior team lead, update the developer password below and hand over this portal URL: <code className="font-mono opacity-90 font-bold">/developer</code>.
                </div>

                <form onSubmit={handlePasswordChange} className="space-y-3">
                  <div>
                    <label className="block text-[10px] opacity-60 uppercase font-semibold mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentDevPassword}
                      onChange={(e) => setCurrentDevPassword(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] opacity-60 uppercase font-semibold mb-1">
                      New Password (min 6 characters)
                    </label>
                    <input
                      type="password"
                      required
                      value={newDevPassword}
                      onChange={(e) => setNewDevPassword(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] opacity-60 uppercase font-semibold mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmDevPassword}
                      onChange={(e) => setConfirmDevPassword(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 focus:outline-none ${
                        isDarkStudio
                          ? 'border-white/10 bg-black/40 text-white focus:border-cyan-400'
                          : 'border-neutral-300 bg-white text-neutral-900 focus:border-cyan-500 shadow-xs'
                      }`}
                    />
                  </div>

                  {handoverStatus && (
                    <div className="text-[11px] font-semibold text-amber-500">
                      {handoverStatus}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white shadow hover:bg-amber-500"
                  >
                    Update Developer Credentials
                  </button>
                </form>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* ── TOAST NOTIFICATION ── */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl animate-in slide-in-from-bottom-3 ${
            isDarkStudio
              ? 'border-emerald-500/40 bg-[#12151c] text-emerald-300'
              : 'border-emerald-500/40 bg-white text-emerald-800 shadow-lg'
          }`}
        >
          <Sparkles className="h-4 w-4 text-emerald-500" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
