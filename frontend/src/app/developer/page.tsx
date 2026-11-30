'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import defaultSiteContent from '../../data/siteContent.json';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Edit3,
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
  Move,
  MoveDown,
  MoveUp,
  Paintbrush,
  Palette,
  Phone,
  Plus,
  Redo,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Shapes,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Tag,
  Target,
  Trash2,
  Type,
  Undo,
  Upload,
  User,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import Smooth3DSlideshow from '../../components/ui/Smooth3DSlideshow';
import { GuestCoverflow } from '../../components/ui/GuestCoverflow';

type ViewportType = 'desktop' | 'tablet' | 'mobile';
type ToolMode = 'select' | 'interact';
type ThemeMode = 'dark' | 'light';
type StudioPage = 'home' | 'team' | 'about' | 'events' | 'workspace' | 'posters';

interface CustomPosterData {
  id?: string;
  enabled?: boolean;
  title?: string;
  headline: string;
  subline: string;
  badge?: string;
  posterImage?: string;
  imageUrl?: string;
  ctaText?: string;
  ctaLink?: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  paddingY?: number;
  borderRadius?: number;
  aspectRatio?: string;
  overlayOpacity?: number;
}

export default function DeveloperStudioPage() {
  // ── Authentication State ──
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [devIdInput, setDevIdInput] = useState('');
  const [devPasswordInput, setDevPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // ── Studio Navigation & Page View ──
  const [activeStudioPage, setActiveStudioPage] = useState<StudioPage>('home');
  const [selectedKey, setSelectedKey] = useState<string>('hero');
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [viewport, setViewport] = useState<ViewportType>('desktop');
  const [canvasTheme, setCanvasTheme] = useState<ThemeMode>('dark');
  const [studioTheme, setStudioTheme] = useState<ThemeMode>('dark');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [searchFilter, setSearchFilter] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // ── Core Content State ──
  const [content, setContent] = useState<any>(defaultSiteContent);

  // ── Undo / Redo History Stack ──
  const [history, setHistory] = useState<any[]>([defaultSiteContent]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // ── Selected Element Style Overrides (Figma / OpenPencil Engine) ──
  const [elementStyles, setElementStyles] = useState<Record<string, {
    width?: number | string;
    height?: number | string;
    paddingX?: number;
    paddingY?: number;
    marginTop?: number;
    marginBottom?: number;
    borderRadius?: number;
    backgroundColor?: string;
    textColor?: string;
    fontSize?: number;
    fontWeight?: string;
    textAlign?: 'left' | 'center' | 'right' | 'justify';
    borderColor?: string;
    borderWidth?: number;
    borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
    shadowPreset?: 'none' | 'subtle' | 'card' | 'glow' | 'deep';
    opacity?: number;
  }>>({});

  // ── Interactive Drag-to-Resize State ──
  const [isDraggingHandle, setIsDraggingHandle] = useState<string | null>(null);
  const resizeOriginRef = useRef<{ x: number; y: number; width: number; height: number }>({ x: 0, y: 0, width: 0, height: 0 });

  // ── Inline Editable Text State ──
  const [editingInlineKey, setEditingInlineKey] = useState<string | null>(null);

  // ── Handover Modal State ──
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [currentDevPassword, setCurrentDevPassword] = useState('');
  const [newDevPassword, setNewDevPassword] = useState('');
  const [confirmDevPassword, setConfirmDevPassword] = useState('');
  const [handoverStatus, setHandoverStatus] = useState('');

  // ── Refs ──
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const selectedElementRef = useRef<HTMLDivElement | null>(null);

  // Check Auth & Load Content on Mount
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
          const merged = { ...defaultSiteContent, ...data };
          setContent(merged);
          setHistory([merged]);
          setHistoryIndex(0);
        }
      } catch {}
    }
    void loadContent();
  }, []);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }

  // Update deep content field safely with Undo History push
  function updateContent(updater: (prev: any) => any, recordHistory = true) {
    setContent((prev: any) => {
      const next = updater(prev);
      setHasUnsavedChanges(true);

      if (recordHistory) {
        setHistory((prevHistory) => {
          const sliced = prevHistory.slice(0, historyIndex + 1);
          return [...sliced, next];
        });
        setHistoryIndex((prevIdx) => prevIdx + 1);
      }

      return { ...next };
    });
  }

  // Undo Functionality
  function handleUndo() {
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      setHistoryIndex(nextIndex);
      setContent(history[nextIndex]);
      setHasUnsavedChanges(true);
      showToast('↶ Undone last change');
    }
  }

  // Redo Functionality
  function handleRedo() {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setContent(history[nextIndex]);
      setHasUnsavedChanges(true);
      showToast('↷ Redone change');
    }
  }

  // Keyboard shortcut listener for Ctrl+Z and Ctrl+Y
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history]);

  // Update specific style for an element
  function updateElementStyle(key: string, updates: Partial<{
    width: number | string;
    height: number | string;
    paddingX: number;
    paddingY: number;
    marginTop: number;
    marginBottom: number;
    borderRadius: number;
    backgroundColor: string;
    textColor: string;
    fontSize: number;
    fontWeight: string;
    textAlign: 'left' | 'center' | 'right' | 'justify';
    borderColor: string;
    borderWidth: number;
    borderStyle: 'solid' | 'dashed' | 'dotted' | 'none';
    shadowPreset: 'none' | 'subtle' | 'card' | 'glow' | 'deep';
    opacity: number;
  }>) {
    setElementStyles((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        ...updates,
      },
    }));
    setHasUnsavedChanges(true);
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

  // Handle Image Upload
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
      showToast('Image uploaded successfully!');
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setUploadingField(null);
    }
  }

  // Publish changes to server API
  async function handlePublishLive() {
    setIsSaving(true);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...content,
          __studioStyles: elementStyles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setHasUnsavedChanges(false);
      showToast('🚀 Published live! All website updates are instantly live.');
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  // Export JSON Backup
  function handleExportJson() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(content, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `edc-site-content-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported site content JSON backup.');
  }

  // Import JSON File
  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        setContent(parsed);
        setHistory((prev) => [...prev, parsed]);
        setHistoryIndex((prev) => prev + 1);
        setHasUnsavedChanges(true);
        showToast('Imported JSON successfully! Click Publish Live to deploy.');
      } catch {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // Handover Password Change
  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newDevPassword !== confirmDevPassword) {
      setHandoverStatus('New passwords do not match.');
      return;
    }
    setHandoverStatus('Updating developer credentials...');
    try {
      const res = await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change-password',
          oldPassword: currentDevPassword,
          newPassword: newDevPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password update failed');
      setHandoverStatus('✅ Password updated successfully! Pass these new credentials to the incoming developer.');
      setCurrentDevPassword('');
      setNewDevPassword('');
      setConfirmDevPassword('');
    } catch (err: any) {
      setHandoverStatus(`❌ ${err.message}`);
    }
  }

  // Select layer and AUTO-SCROLL directly to it on the canvas
  function selectLayerAndScroll(key: string, page: StudioPage = activeStudioPage) {
    if (page !== activeStudioPage) {
      setActiveStudioPage(page);
    }
    setSelectedKey(key);

    // Auto-scroll the canvas smoothly to that section
    setTimeout(() => {
      const sectionId = key.split('.')[0];
      const targetEl = document.getElementById(`canvas-${sectionId}`) || document.getElementById(`canvas-${key}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  }

  // Intercept all canvas clicks - NEVER REDIRECT AWAY FROM /developer
  function handleCanvasElementClick(key: string, e: React.MouseEvent, targetPage?: StudioPage) {
    e.preventDefault();
    e.stopPropagation();

    if (targetPage && targetPage !== activeStudioPage) {
      setActiveStudioPage(targetPage);
    }
    setSelectedKey(key);

    const sectionId = key.split('.')[0];
    const targetEl = document.getElementById(`canvas-${sectionId}`) || document.getElementById(`canvas-${key}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // Apply Graphic Poster as Site Footer
  function applyPosterAsFooter(poster: CustomPosterData) {
    updateContent((prev) => ({
      ...prev,
      footer: {
        ...(prev.footer || {}),
        customPoster: {
          enabled: true,
          headline: poster.headline,
          subline: poster.subline,
          badge: poster.badge || 'EDC AITR Special Conclave',
          posterImage: poster.posterImage || poster.imageUrl || '',
          ctaText: poster.ctaText || 'Explore Live Events',
          ctaLink: poster.ctaLink || '/events',
          bgColor: poster.bgColor || '#121316',
          textColor: poster.textColor || '#ffffff',
          accentColor: poster.accentColor || '#C01E30',
          paddingY: poster.paddingY ?? 48,
          borderRadius: poster.borderRadius ?? 28,
          overlayOpacity: poster.overlayOpacity ?? 0.65,
        },
      },
    }));
    showToast('🚀 Applied graphic poster as site footer! You can preview it in the Footer section.');
  }

  // Start Interactive Handle Dragging
  function handleResizeStart(handle: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingHandle(handle);

    const el = selectedElementRef.current;
    const rect = el ? el.getBoundingClientRect() : { width: 300, height: 200 };
    resizeOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      width: rect.width,
      height: rect.height,
    };

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - resizeOriginRef.current.x;
      const dy = moveEvent.clientY - resizeOriginRef.current.y;

      let newW = resizeOriginRef.current.width;
      let newH = resizeOriginRef.current.height;

      if (handle.includes('e')) newW = Math.max(120, resizeOriginRef.current.width + dx);
      if (handle.includes('w')) newW = Math.max(120, resizeOriginRef.current.width - dx);
      if (handle.includes('s')) newH = Math.max(40, resizeOriginRef.current.height + dy);
      if (handle.includes('n')) newH = Math.max(40, resizeOriginRef.current.height - dy);

      updateElementStyle(selectedKey, {
        width: Math.round(newW),
        height: Math.round(newH),
      });
    };

    const onMouseUp = () => {
      setIsDraggingHandle(null);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  const isDarkStudio = studioTheme === 'dark';
  const isDarkCanvas = canvasTheme === 'dark';
  const currentStyles = elementStyles[selectedKey] || {};

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: LOGIN WALL (If not authenticated)
  // ─────────────────────────────────────────────────────────────────────────────
  if (isAuthenticated === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#07090e] text-white">
        <div className="flex items-center gap-3 text-sm font-semibold text-neutral-400">
          <RefreshCw className="h-5 w-5 animate-spin text-[#C01E30]" />
          <span>Initializing OpenPencil Studio...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen w-screen items-center justify-center bg-[#0a0c12] p-4 text-white">
        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#12151c]/90 p-8 shadow-2xl backdrop-blur-2xl">
          <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-[#C01E30]/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

          <div className="relative mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#C01E30] to-rose-600 shadow-lg shadow-[#C01E30]/30">
              <Shapes className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">EDC OpenPencil Studio</h1>
            <p className="mt-1 text-xs text-neutral-400">Visual Site &amp; Component Editor</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {authError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center text-xs font-semibold text-rose-300">
                {authError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-400">Developer ID</label>
              <input
                type="text"
                value={devIdInput}
                onChange={(e) => setDevIdInput(e.target.value)}
                placeholder="developer@edc.acropolis.in or edc-developer"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white placeholder-neutral-500 outline-none focus:border-[#C01E30] focus:ring-1 focus:ring-[#C01E30]"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-400">Developer Password</label>
              <input
                type="password"
                value={devPasswordInput}
                onChange={(e) => setDevPasswordInput(e.target.value)}
                placeholder="edc@aitr#2026"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white placeholder-neutral-500 outline-none focus:border-[#C01E30] focus:ring-1 focus:ring-[#C01E30]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C01E30] to-rose-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#C01E30]/25 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
            >
              {authBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              <span>Unlock Developer Studio</span>
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors">
              <ArrowLeft className="h-3 w-3" />
              <span>Return to Public Website</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: FULL OPENPENCIL FIGMA-STYLE DEVELOPER STUDIO
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div
      className={`dev-studio flex h-screen w-screen flex-col overflow-hidden select-none ${
        isDarkStudio ? 'bg-[#0a0c10] text-[#e1e4ea]' : 'bg-[#f0f2f5] text-[#1c1f26]'
      }`}
    >
      {/* ── TOP CONTROL BAR ── */}
      <header
        className={`flex h-14 shrink-0 items-center justify-between border-b px-3 sm:px-4 z-40 transition-colors ${
          isDarkStudio ? 'bg-[#101217] border-white/10' : 'bg-white border-neutral-200 shadow-xs'
        }`}
      >
        {/* Left: Branding, Page Navigator & Undo/Redo */}
        <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar py-1">
          <div className="flex items-center gap-2 pr-2 border-r border-white/10 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-[#C01E30] to-rose-600 text-white shadow-md">
              <Shapes className="h-4 w-4" />
            </div>
            <div className="hidden sm:block leading-none">
              <span className="text-xs font-black tracking-tight">OpenPencil Studio</span>
              <span className="block text-[10px] text-emerald-400 font-mono">v3.2 · Full Control</span>
            </div>
          </div>

          {/* UNDO / REDO BUTTONS */}
          <div className="flex items-center gap-1 bg-black/20 p-1 rounded-xl shrink-0 border border-white/10">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                historyIndex > 0 ? 'text-white hover:bg-white/10 hover:text-cyan-400' : 'text-neutral-600 cursor-not-allowed'
              }`}
              title="Undo Change (Ctrl+Z)"
            >
              <Undo className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                historyIndex < history.length - 1 ? 'text-white hover:bg-white/10 hover:text-cyan-400' : 'text-neutral-600 cursor-not-allowed'
              }`}
              title="Redo Change (Ctrl+Y)"
            >
              <Redo className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* PAGE SELECTOR TABS */}
          <div className="flex items-center gap-1 bg-black/20 p-1 rounded-xl shrink-0">
            {[
              { id: 'home', label: 'Home Page', icon: Layout },
              { id: 'team', label: 'EDC Anchors', icon: Users },
              { id: 'about', label: 'About AIIH', icon: Globe },
              { id: 'events', label: 'Events Hub', icon: Zap },
              { id: 'posters', label: 'Poster Designer', icon: Paintbrush },
              { id: 'workspace', label: 'Workspace', icon: Sliders },
            ].map((p) => {
              const Icon = p.icon;
              const isActive = activeStudioPage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveStudioPage(p.id as StudioPage);
                    setSelectedKey(p.id === 'home' ? 'hero' : p.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C01E30] text-white shadow-xs'
                      : isDarkStudio
                      ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                      : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Tools, Viewports & Canvas Theme Controls */}
        <div className="hidden md:flex items-center gap-2">
          {/* Viewport Widths */}
          <div className={`flex items-center rounded-xl p-0.5 border ${isDarkStudio ? 'bg-black/30 border-white/10' : 'bg-neutral-100 border-neutral-300'}`}>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`p-1.5 rounded-lg ${viewport === 'desktop' ? 'bg-[#C01E30] text-white' : 'text-neutral-400 hover:text-white'}`}
              title="Desktop (1240px)"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              className={`p-1.5 rounded-lg ${viewport === 'tablet' ? 'bg-[#C01E30] text-white' : 'text-neutral-400 hover:text-white'}`}
              title="Tablet (768px)"
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`p-1.5 rounded-lg ${viewport === 'mobile' ? 'bg-[#C01E30] text-white' : 'text-neutral-400 hover:text-white'}`}
              title="Mobile (375px)"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* DUAL CANVAS THEME SWITCHER */}
          <div className={`flex items-center rounded-xl p-0.5 border ${isDarkStudio ? 'bg-black/30 border-white/10' : 'bg-neutral-100 border-neutral-300'}`}>
            <button
              type="button"
              onClick={() => setCanvasTheme('dark')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                canvasTheme === 'dark' ? 'bg-neutral-800 text-white shadow-xs' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Moon className="h-3 w-3" />
              <span>Dark Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasTheme('light')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                canvasTheme === 'light' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Light Canvas</span>
            </button>
          </div>

          {/* Zoom Controls */}
          <div className={`flex items-center rounded-xl border px-1 ${isDarkStudio ? 'border-white/10 bg-black/20' : 'border-neutral-300 bg-neutral-100'}`}>
            <button type="button" onClick={() => setZoomLevel((z) => Math.max(50, z - 10))} className="p-1 hover:text-[#C01E30]">
              <Minus className="h-3 w-3" />
            </button>
            <span className="px-1 text-[11px] font-mono font-bold w-10 text-center">{zoomLevel}%</span>
            <button type="button" onClick={() => setZoomLevel((z) => Math.min(150, z + 10))} className="p-1 hover:text-[#C01E30]">
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Right: Publish, Handover & Actions */}
        <div className="flex items-center gap-2">
          {/* Studio Shell Theme Toggle */}
          <button
            type="button"
            onClick={() => setStudioTheme(isDarkStudio ? 'light' : 'dark')}
            className={`p-2 rounded-xl border ${isDarkStudio ? 'border-white/10 text-neutral-400 hover:text-white' : 'border-neutral-300 text-neutral-600 hover:text-black'}`}
            title="Toggle Studio Interface Theme"
          >
            {isDarkStudio ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Export JSON */}
          <button
            type="button"
            onClick={handleExportJson}
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
              isDarkStudio ? 'border-white/10 hover:bg-white/5' : 'border-neutral-300 hover:bg-neutral-100'
            }`}
            title="Export siteContent.json backup"
          >
            <Download className="h-3 w-3" />
            <span>Export</span>
          </button>

          {/* Import JSON */}
          <label
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              isDarkStudio ? 'border-white/10 hover:bg-white/5' : 'border-neutral-300 hover:bg-neutral-100'
            }`}
            title="Import custom siteContent.json"
          >
            <Upload className="h-3 w-3" />
            <span>Import</span>
            <input ref={jsonImportRef} type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>

          {/* Handover Credentials */}
          <button
            type="button"
            onClick={() => setShowHandoverModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 hover:bg-amber-500/20 text-xs font-bold transition-all"
            title="Handover developer ID and password"
          >
            <Key className="h-3 w-3" />
            <span className="hidden sm:inline">Handover</span>
          </button>

          {/* Publish Live Button */}
          <button
            type="button"
            onClick={handlePublishLive}
            disabled={isSaving}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-md ${
              hasUnsavedChanges
                ? 'bg-gradient-to-r from-[#C01E30] to-rose-600 animate-pulse'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isSaving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{isSaving ? 'Publishing...' : hasUnsavedChanges ? 'Publish Changes' : 'Publish Live'}</span>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-500 transition-colors"
            title="Exit Developer Studio"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ── MAIN STUDIO BODY: 3-PANE LAYOUT ── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── LEFT PANE: LAYERS & PAGE SECTIONS (Auto-Scrolls Canvas on Click) ── */}
        <aside
          className={`w-64 sm:w-72 shrink-0 border-r flex flex-col z-20 transition-colors ${
            isDarkStudio ? 'bg-[#101217] border-white/10' : 'bg-white border-neutral-200'
          }`}
        >
          {/* Search Layers */}
          <div className="p-3 border-b border-inherit">
            <div className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border text-xs ${
              isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-300 bg-neutral-50'
            }`}>
              <Search className="h-3.5 w-3.5 text-neutral-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search layers & elements..."
                className="w-full bg-transparent outline-none placeholder-neutral-500 font-medium"
              />
            </div>
          </div>

          {/* Layers List for Active Page */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400">
              {activeStudioPage.toUpperCase()} ELEMENTS
            </div>

            {/* HOME PAGE LAYERS */}
            {activeStudioPage === 'home' && (
              <>
                {[
                  { key: 'announcement', label: 'Top Announcement Banner', icon: Tag },
                  { key: 'hero', label: 'Hero Section & Headline', icon: Layout },
                  { key: 'hero.primaryBtn', label: 'Hero Primary Action Button', icon: LinkIcon },
                  { key: 'hero.secondaryBtn', label: 'Hero Secondary Action Button', icon: LinkIcon },
                  { key: 'summit', label: 'E-Summit Flagship Conclave', icon: Zap },
                  { key: 'speakers', label: 'Keynote Speakers Grid (16)', icon: Mic },
                  { key: 'investors', label: 'Angel Investors Coverflow (6)', icon: Target },
                  { key: 'initiatives', label: 'Initiatives & Hackathons (6)', icon: Grid },
                  { key: 'metrics', label: 'Audited Impact Metrics (6)', icon: Hash },
                  { key: 'team', label: 'Anchors & Leadership Roles', icon: Users },
                  { key: 'footer', label: 'Site Footer & Custom Poster', icon: Box },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
                    const Icon = item.icon;
                    const isSelected = selectedKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectLayerAndScroll(item.key, 'home')}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-xs'
                            : isDarkStudio
                            ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                            : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />}
                      </button>
                    );
                  })}
              </>
            )}

            {/* ANCHORS & TEAM PAGE LAYERS */}
            {activeStudioPage === 'team' && (
              <>
                <div className="mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const newMember = {
                        id: `member-${Date.now()}`,
                        name: 'New Anchor / Lead',
                        designation: 'Department Coordinator',
                        role: 'core_team',
                        image: '/Images/IMG_20250917_122718.jpg',
                        linkedin: 'https://linkedin.com',
                      };
                      updateContent((prev) => ({
                        ...prev,
                        team: [...(prev.team || []), newMember],
                      }));
                      selectLayerAndScroll(`team.${(content.team || []).length}`, 'team');
                      showToast('Added new team member. Edit details in Inspector.');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#C01E30] text-white text-xs font-bold hover:bg-[#a01828] transition-all shadow-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add New Anchor / Member</span>
                  </button>
                </div>

                {(content.team || []).map((m: any, idx: number) => {
                  const key = `team.${idx}`;
                  const isSelected = selectedKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectLayerAndScroll(key, 'team')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                          : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{m.name || `Member #${idx + 1}`}</span>
                      </div>
                      <span className="text-[10px] opacity-60 font-mono uppercase">{m.role}</span>
                    </button>
                  );
                })}
              </>
            )}

            {/* ABOUT AIIH PAGE LAYERS */}
            {activeStudioPage === 'about' && (
              <>
                {[
                  { key: 'about.hero', label: 'About Hero & Vision', icon: Layout },
                  { key: 'about.mission', label: 'Mission & Strategic Intent', icon: Target },
                  { key: 'about.objectives', label: 'Core Objectives (3)', icon: Grid },
                  { key: 'about.milestones', label: 'Historical Milestones', icon: Hash },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectLayerAndScroll(item.key, 'about')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                          : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* EVENTS HUB LAYERS */}
            {activeStudioPage === 'events' && (
              <>
                {[
                  { key: 'eventsPage.hero', label: 'Events Hero & Season Badge', icon: Layout },
                  { key: 'eventsPage.conclaves', label: 'Active Conclaves & Hackathons', icon: Zap },
                  { key: 'eventsPage.categories', label: 'Category Filter Pills', icon: Tag },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectLayerAndScroll(item.key, 'events')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                          : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* GRAPHIC POSTER STUDIO LAYERS */}
            {activeStudioPage === 'posters' && (
              <>
                <div className="mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const newPoster: CustomPosterData = {
                        id: `poster-${Date.now()}`,
                        title: 'New Graphic Banner',
                        headline: 'Student Founders Conclave 2026',
                        subline: 'Central India’s Largest Entrepreneurship Platform',
                        badge: 'Featured Announcement',
                        posterImage: '/Images/IMG_20250917_122718.jpg',
                        ctaText: 'Explore Conclave',
                        ctaLink: '/events',
                        bgColor: '#0e1015',
                        textColor: '#ffffff',
                        accentColor: '#C01E30',
                        paddingY: 48,
                        borderRadius: 28,
                        aspectRatio: '16:9',
                      };
                      updateContent((prev) => ({
                        ...prev,
                        customPosters: [...(prev.customPosters || []), newPoster],
                      }));
                      selectLayerAndScroll(`posters.${(content.customPosters || []).length}`, 'posters');
                      showToast('Created new graphic poster frame.');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-black text-xs font-bold shadow-md"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create Graphic Poster</span>
                  </button>
                </div>

                {(content.customPosters || []).map((p: CustomPosterData, idx: number) => {
                  const key = `posters.${idx}`;
                  const isSelected = selectedKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectLayerAndScroll(key, 'posters')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                          : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Paintbrush className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{p.title || `Graphic Poster #${idx + 1}`}</span>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* WORKSPACE PREVIEW LAYERS */}
            {activeStudioPage === 'workspace' && (
              <>
                {[
                  { key: 'workspaceSettings.motd', label: 'Message of the Day', icon: FileText },
                  { key: 'workspaceSettings.scanner', label: 'Gate Scanner Directives', icon: Zap },
                ].map((item) => {
                  const isSelected = selectedKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectLayerAndScroll(item.key, 'workspace')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                          : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </aside>

        {/* ── CENTER PANE: THE INTERACTIVE CANVAS ── */}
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
            {/* Canvas Device Top Header */}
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
                  edc-aitr.ac.in · {activeStudioPage.toUpperCase()} · {viewport.toUpperCase()} · {canvasTheme.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-cyan-400 font-bold bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                  Double-click text to edit inline · Drag corners to resize
                </span>
              </div>
            </div>

            {/* LIVE INTERACTIVE CANVAS CONTENT */}
            <div className="p-4 sm:p-8 space-y-12">
              {/* ─────────────────────────────────────────────────────────────
                  PAGE 1: HOME PAGE
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'home' && (
                <>
                  {/* 1. TOP ANNOUNCEMENT BANNER */}
                  {content.announcement?.enabled && (
                    <div
                      id="canvas-announcement"
                      onClick={(e) => handleCanvasElementClick('announcement', e)}
                      className={`group relative rounded-xl border p-2.5 text-center text-xs transition-all cursor-pointer ${
                        selectedKey === 'announcement'
                          ? 'border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/40'
                          : isDarkCanvas
                          ? 'border-amber-500/30 bg-amber-500/10 hover:border-cyan-400'
                          : 'border-amber-400 bg-amber-50 text-amber-900 hover:border-cyan-500'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2 font-semibold">
                        <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300">
                          {content.announcement.badge || 'ANN'}
                        </span>
                        <span>{content.announcement.text}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  )}

                  {/* 2. HERO SECTION */}
                  <div
                    id="canvas-hero"
                    onClick={(e) => handleCanvasElementClick('hero', e)}
                    style={{
                      width: currentStyles.width || undefined,
                      paddingTop: currentStyles.paddingY ? `${currentStyles.paddingY}px` : undefined,
                      paddingBottom: currentStyles.paddingY ? `${currentStyles.paddingY}px` : undefined,
                      borderRadius: currentStyles.borderRadius ? `${currentStyles.borderRadius}px` : undefined,
                      backgroundColor: currentStyles.backgroundColor || undefined,
                    }}
                    className={`group relative rounded-2xl border p-6 sm:p-10 text-center transition-all cursor-pointer ${
                      selectedKey.startsWith('hero')
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40'
                        : isDarkCanvas
                        ? 'border-white/10 hover:border-cyan-400/60'
                        : 'border-neutral-200 bg-white hover:border-cyan-500/60 shadow-xs'
                    }`}
                  >
                    {/* Active Figma Bounding Box & Resize Handles */}
                    {selectedKey === 'hero' && (
                      <div className="absolute inset-0 pointer-events-none border-2 border-cyan-400 rounded-inherit">
                        <div className="absolute -top-3 left-4 bg-cyan-500 text-black px-2 py-0.5 rounded text-[9px] font-black uppercase">
                          Hero Section
                        </div>
                        {/* 4 Corner Resize Handles */}
                        <div onMouseDown={(e) => handleResizeStart('nw', e)} className="pointer-events-auto absolute -top-1.5 -left-1.5 h-3 w-3 bg-white border-2 border-cyan-500 cursor-nwse-resize rounded-xs" />
                        <div onMouseDown={(e) => handleResizeStart('ne', e)} className="pointer-events-auto absolute -top-1.5 -right-1.5 h-3 w-3 bg-white border-2 border-cyan-500 cursor-nesw-resize rounded-xs" />
                        <div onMouseDown={(e) => handleResizeStart('se', e)} className="pointer-events-auto absolute -bottom-1.5 -right-1.5 h-3 w-3 bg-white border-2 border-cyan-500 cursor-nwse-resize rounded-xs" />
                        <div onMouseDown={(e) => handleResizeStart('sw', e)} className="pointer-events-auto absolute -bottom-1.5 -left-1.5 h-3 w-3 bg-white border-2 border-cyan-500 cursor-nesw-resize rounded-xs" />
                      </div>
                    )}

                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs mb-4">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C01E30]" />
                      <span>{content.hero?.eyebrow}</span>
                    </div>

                    <h1
                      style={{ fontSize: currentStyles.fontSize ? `${currentStyles.fontSize}px` : undefined }}
                      className="text-3xl sm:text-5xl font-extrabold tracking-tight max-w-3xl mx-auto leading-tight"
                    >
                      {content.hero?.headline}{' '}
                      <span className="text-[#C01E30]">{content.hero?.headlineAccent}</span>
                    </h1>

                    <p className="mt-4 text-sm sm:text-base max-w-2xl mx-auto opacity-80 leading-relaxed">
                      {content.hero?.description}
                    </p>

                    {/* Hero Action Buttons */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <div
                        onClick={(e) => handleCanvasElementClick('hero.primaryBtn', e)}
                        className={`rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-all shadow-md ${
                          selectedKey === 'hero.primaryBtn'
                            ? 'ring-2 ring-cyan-500 bg-[#C01E30] text-white'
                            : 'bg-[#C01E30] text-white hover:ring-2 hover:ring-cyan-500'
                        }`}
                      >
                        {content.hero?.primaryBtn?.label || 'Explore Live Events'} →
                      </div>

                      <div
                        onClick={(e) => handleCanvasElementClick('hero.secondaryBtn', e)}
                        className={`rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                          selectedKey === 'hero.secondaryBtn' ? 'ring-2 ring-cyan-500' : 'hover:ring-2 hover:ring-cyan-500'
                        } border-white/20 bg-white/5 text-neutral-200`}
                      >
                        {content.hero?.secondaryBtn?.label || 'Sign In to Portal'}
                      </div>
                    </div>
                  </div>

                  {/* 3. E-SUMMIT FLAGSHIP SECTION */}
                  <div
                    id="canvas-summit"
                    onClick={(e) => handleCanvasElementClick('summit', e)}
                    className={`relative rounded-2xl border p-6 sm:p-8 transition-all cursor-pointer ${
                      selectedKey === 'summit'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C01E30]">
                        {content.summit?.badge || 'Flagship Annual Conclave'}
                      </span>
                      <span className="text-xs text-neutral-400 font-mono">
                        {content.summit?.datesText || 'Announcing Soon'}
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight">{content.summit?.title}</h2>
                    <p className="mt-1 text-sm font-semibold text-[#C01E30]">{content.summit?.subtitle}</p>
                    <p className="mt-3 text-xs sm:text-sm opacity-80 max-w-2xl leading-relaxed">{content.summit?.summary}</p>
                  </div>

                  {/* 4. KEYNOTE SPEAKERS ARCHIVE */}
                  <div
                    id="canvas-speakers"
                    onClick={(e) => handleCanvasElementClick('speakers', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'speakers'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">Distinguished Guests</span>
                        <h3 className="text-xl font-bold">Keynote Speakers ({(content.speakers || []).length})</h3>
                      </div>
                      <span className="text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/5">Interactive 3D Carousel</span>
                    </div>
                    <div className="py-2">
                      <GuestCoverflow guests={(content.speakers || []).slice(0, 8)} />
                    </div>
                  </div>

                  {/* 5. ANGEL INVESTORS COVERFLOW */}
                  <div
                    id="canvas-investors"
                    onClick={(e) => handleCanvasElementClick('investors', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'investors'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">Venture Ecosystem</span>
                        <h3 className="text-xl font-bold">Angel Investors &amp; VCs ({(content.investors || []).length})</h3>
                      </div>
                      <span className="text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/5">Smooth 3D Slideshow</span>
                    </div>
                    <div className="py-2">
                      <Smooth3DSlideshow
                        slides={(content.investors || []).map((inv: any) => ({
                          image: { src: inv.image || inv.avatar_ref || '', alt: inv.name },
                          title: `${inv.name || 'Investor'}\n${inv.designation || 'Venture Capital'}\n${inv.firm || 'Venture Partner'}`,
                        }))}
                        cardWidth={260}
                        cardHeight={360}
                        autoplay={false}
                      />
                    </div>
                  </div>

                  {/* 6. INITIATIVES & HACKATHONS */}
                  <div
                    id="canvas-initiatives"
                    onClick={(e) => handleCanvasElementClick('initiatives', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'initiatives'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">Action Platforms</span>
                        <h3 className="text-xl font-bold">Initiatives &amp; Hackathons ({(content.initiatives || []).length})</h3>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {(content.initiatives || []).slice(0, 6).map((init: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border border-white/10 bg-white/5 space-y-1">
                          <span className="text-[9px] font-bold uppercase text-[#C01E30]">{init.badge || 'Initiative'}</span>
                          <h4 className="text-xs font-bold">{init.title}</h4>
                          <p className="text-[11px] opacity-70 line-clamp-2">{init.desc || init.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 7. AUDITED IMPACT NUMBERS */}
                  <div
                    id="canvas-metrics"
                    onClick={(e) => handleCanvasElementClick('metrics', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'metrics'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="mb-4">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">Impact Metrics</span>
                      <h3 className="text-xl font-bold">Our Audited Numbers</h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-center">
                      {(content.metrics || []).map((m: any, idx: number) => (
                        <div key={idx} className="p-2.5 rounded-xl border border-white/10 bg-white/5">
                          <div className="text-lg font-black text-[#C01E30]">{m.value}</div>
                          <div className="text-[11px] font-bold">{m.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 8. ANCHORS & LEADERSHIP PREVIEW ON HOME */}
                  <div
                    id="canvas-team"
                    onClick={(e) => handleCanvasElementClick('team', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'team' || selectedKey.startsWith('team.')
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">Leadership &amp; Operators</span>
                        <h3 className="text-xl font-bold">Anchors &amp; Core Team ({(content.team || []).length})</h3>
                      </div>
                      <span className="text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/5 font-mono">
                        Click to Edit Members
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(content.team || []).slice(0, 8).map((m: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border border-white/10 bg-white/5 text-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.image || m.avatar_ref || '/Images/IMG_20250917_122718.jpg'}
                            alt={m.name}
                            className="h-16 w-16 rounded-full object-cover mx-auto mb-2 border border-white/10 shadow-xs"
                          />
                          <h5 className="text-xs font-bold truncate">{m.name}</h5>
                          <p className="text-[10px] text-[#C01E30] truncate">{m.designation}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 9. SITE FOOTER OR CUSTOM GRAPHIC POSTER FOOTER */}
                  <div
                    id="canvas-footer"
                    onClick={(e) => handleCanvasElementClick('footer', e)}
                    className={`relative rounded-3xl border transition-all cursor-pointer overflow-hidden ${
                      selectedKey === 'footer'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    {content.footer?.customPoster?.enabled ? (
                      /* RENDER USER-DESIGNED GRAPHIC POSTER AS FOOTER */
                      <div
                        style={{
                          backgroundColor: content.footer.customPoster.bgColor || '#121316',
                          color: content.footer.customPoster.textColor || '#ffffff',
                          borderRadius: content.footer.customPoster.borderRadius ?? 28,
                          padding: `${content.footer.customPoster.paddingY ?? 48}px 24px`,
                          backgroundImage: content.footer.customPoster.posterImage ? `url(${content.footer.customPoster.posterImage})` : undefined,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                        className="relative text-center shadow-xl"
                      >
                        <div
                          style={{ opacity: content.footer.customPoster.overlayOpacity ?? 0.65 }}
                          className="absolute inset-0 bg-black pointer-events-none"
                        />
                        <div className="relative z-10 max-w-2xl mx-auto space-y-3">
                          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/60 border border-white/20">
                            {content.footer.customPoster.badge || 'Live Graphic Poster Footer'}
                          </span>
                          <h2 className="text-2xl sm:text-4xl font-black tracking-tight">{content.footer.customPoster.headline}</h2>
                          <p className="text-xs sm:text-sm opacity-80">{content.footer.customPoster.subline}</p>
                          {content.footer.customPoster.ctaText && (
                            <div className="pt-2">
                              <span
                                style={{ backgroundColor: content.footer.customPoster.accentColor || '#C01E30' }}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-md"
                              >
                                {content.footer.customPoster.ctaText} →
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* Standard Footer Preview */
                      <div className="p-8 bg-[#121316] text-white text-center space-y-4">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">Standard Modular Footer</span>
                        <h3 className="text-2xl font-bold">EDC AITR · Acropolis Indore</h3>
                        <p className="text-xs text-neutral-400">{content.footer?.tagline || 'Empowering student founders across Central India.'}</p>
                        <div className="pt-2 text-xs text-neutral-500">Click to customize or apply graphic poster as footer.</div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 2: EDC ANCHORS & TEAM (/team)
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'team' && (
                <div id="canvas-team" className="space-y-6">
                  <div className="border-b border-white/10 pb-4 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C01E30]">Directory Editor</span>
                      <h2 className="text-2xl font-black">EDC Anchors &amp; Core Team Members</h2>
                    </div>
                    <span className="text-xs px-3 py-1 rounded-full bg-[#C01E30]/20 text-[#C01E30] font-bold">
                      {(content.team || []).length} Anchors Registered
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {(content.team || []).map((m: any, idx: number) => {
                      const key = `team.${idx}`;
                      const isSelected = selectedKey === key;
                      return (
                        <div
                          key={key}
                          id={`canvas-${key}`}
                          onClick={(e) => handleCanvasElementClick(key, e)}
                          className={`relative rounded-2xl border p-4 text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                              : 'border-white/10 hover:border-cyan-400/60 bg-white/5'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.image || m.avatar_ref || '/Images/IMG_20250917_122718.jpg'}
                            alt={m.name}
                            className="h-24 w-24 rounded-full object-cover mx-auto mb-3 border-2 border-white/10 shadow-md"
                          />
                          <h4 className="text-sm font-bold text-white">{m.name}</h4>
                          <p className="text-xs text-[#C01E30] font-semibold">{m.designation}</p>
                          <span className="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-white/10 text-neutral-300">
                            {m.role || 'core_team'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 3: ABOUT AIIH & EDC (/about)
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'about' && (
                <div id="canvas-about" className="space-y-6">
                  <div
                    onClick={(e) => handleCanvasElementClick('about.hero', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'about.hero' ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#C01E30] uppercase tracking-wider block mb-1">
                      {content.about?.heroEyebrow || 'Incubation Hub'}
                    </span>
                    <h2 className="text-3xl font-black">{content.about?.heroTitle || 'Empowering Student Innovation'}</h2>
                    <p className="mt-2 text-sm opacity-80 leading-relaxed">{content.about?.heroSubtitle}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      onClick={(e) => handleCanvasElementClick('about.mission', e)}
                      className={`rounded-2xl border p-5 transition-all cursor-pointer ${
                        selectedKey === 'about.mission' ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10'
                      }`}
                    >
                      <h3 className="text-base font-bold text-white mb-1">Our Mission</h3>
                      <p className="text-xs opacity-80 leading-relaxed">{content.about?.mission}</p>
                    </div>

                    <div
                      onClick={(e) => handleCanvasElementClick('about.vision', e)}
                      className={`rounded-2xl border p-5 transition-all cursor-pointer ${
                        selectedKey === 'about.vision' ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10'
                      }`}
                    >
                      <h3 className="text-base font-bold text-white mb-1">Our Vision</h3>
                      <p className="text-xs opacity-80 leading-relaxed">{content.about?.vision}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 4: EVENTS HUB (/events)
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'events' && (
                <div id="canvas-events" className="space-y-6">
                  <div
                    onClick={(e) => handleCanvasElementClick('eventsPage.hero', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'eventsPage.hero' ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#C01E30] uppercase tracking-wider block mb-1">
                      {content.eventsPage?.badge || 'Active Conclaves'}
                    </span>
                    <h2 className="text-3xl font-black">{content.eventsPage?.headline || 'Live Conclaves & Hackathons'}</h2>
                    <p className="mt-2 text-sm opacity-80">{content.eventsPage?.subline}</p>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 5: GRAPHIC POSTER & BANNER STUDIO
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'posters' && (
                <div id="canvas-posters" className="space-y-6">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Graphic Poster Studio</span>
                      <h2 className="text-2xl font-black">Design Posters, Banners &amp; Custom Footers</h2>
                    </div>
                    <span className="text-xs font-mono text-neutral-400">OpenPencil Canvas</span>
                  </div>

                  {(content.customPosters || []).map((poster: CustomPosterData, idx: number) => {
                    const key = `posters.${idx}`;
                    const isSelected = selectedKey === key;
                    return (
                      <div
                        key={key}
                        id={`canvas-${key}`}
                        onClick={(e) => handleCanvasElementClick(key, e)}
                        className={`relative rounded-3xl border overflow-hidden transition-all cursor-pointer shadow-xl ${
                          isSelected ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10 hover:border-cyan-400'
                        }`}
                      >
                        <div
                          style={{
                            backgroundColor: poster.bgColor || '#0e1015',
                            color: poster.textColor || '#ffffff',
                            borderRadius: poster.borderRadius ?? 24,
                            padding: `${poster.paddingY ?? 40}px 24px`,
                            backgroundImage: poster.imageUrl || poster.posterImage ? `url(${poster.imageUrl || poster.posterImage})` : undefined,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          }}
                          className="relative text-center"
                        >
                          {/* Dark overlay */}
                          <div
                            style={{ opacity: poster.overlayOpacity ?? 0.6 }}
                            className="absolute inset-0 bg-black pointer-events-none"
                          />

                          <div className="relative z-10 max-w-2xl mx-auto space-y-3">
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-black/60 border border-white/20">
                              {poster.badge || 'Graphic Poster Banner'}
                            </span>
                            <h2 className="text-3xl sm:text-5xl font-black tracking-tight">{poster.headline}</h2>
                            <p className="text-sm opacity-80 max-w-xl mx-auto">{poster.subline}</p>

                            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                              {poster.ctaText && (
                                <span
                                  style={{ backgroundColor: poster.accentColor || '#C01E30' }}
                                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-md"
                                >
                                  {poster.ctaText} →
                                </span>
                              )}

                              {/* ONE-CLICK SET AS FOOTER ACTION */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  applyPosterAsFooter(poster);
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black shadow-lg transition-all"
                              >
                                <Zap className="h-3.5 w-3.5" />
                                <span>Set This Poster as Site Footer</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 6: WORKSPACE PREVIEW
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'workspace' && (
                <div id="canvas-workspace" className="space-y-6">
                  <div
                    onClick={(e) => handleCanvasElementClick('workspaceSettings.motd', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'workspaceSettings.motd' ? 'border-cyan-500 ring-2 ring-cyan-500/40' : 'border-white/10'
                    }`}
                  >
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block mb-1">
                      Staff Portal Announcement
                    </span>
                    <h3 className="text-xl font-bold">{content.workspaceSettings?.motd || 'Team Workspace'}</h3>
                    <p className="mt-2 text-xs opacity-80">{content.workspaceSettings?.gateScannerGuideline}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* ── RIGHT PANE: UNIVERSAL OPENPENCIL PROPERTIES INSPECTOR ── */}
        <aside
          className={`w-72 sm:w-80 shrink-0 border-l flex flex-col z-20 transition-colors ${
            isDarkStudio ? 'bg-[#101217] border-white/10' : 'bg-white border-neutral-200'
          }`}
        >
          {/* Header */}
          <div className="p-3 border-b border-inherit flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-black uppercase tracking-wider">Properties Inspector</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 truncate max-w-[120px]">
              {selectedKey}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
            {/* 1. UNIVERSAL CONTENT & TEXT EDITING (ALWAYS PRESENT FOR THE SELECTED ELEMENT!) */}
            <div className="space-y-3 pb-4 border-b border-inherit">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-neutral-400">
                <span>Text Content &amp; Media</span>
                <Edit3 className="h-3.5 w-3.5 text-cyan-400" />
              </div>

              {/* A. HERO SECTION */}
              {selectedKey === 'hero' && (
                <>
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Eyebrow Badge</label>
                    <input
                      type="text"
                      value={content.hero?.eyebrow || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, hero: { ...prev.hero, eyebrow: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Main Headline</label>
                    <input
                      type="text"
                      value={content.hero?.headline || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, hero: { ...prev.hero, headline: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Headline Accent (Red Text)</label>
                    <input
                      type="text"
                      value={content.hero?.headlineAccent || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, hero: { ...prev.hero, headlineAccent: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs text-[#C01E30] font-bold ${
                        isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-300 bg-neutral-50'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Narrative Description</label>
                    <textarea
                      rows={3}
                      value={content.hero?.description || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, hero: { ...prev.hero, description: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </>
              )}

              {/* B. HERO PRIMARY & SECONDARY BUTTONS */}
              {selectedKey.startsWith('hero.') && (
                <>
                  {(() => {
                    const btnKey = selectedKey.split('.')[1];
                    const btn = content.hero?.[btnKey] || {};
                    return (
                      <>
                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Button Label</label>
                          <input
                            type="text"
                            value={btn.label || ''}
                            onChange={(e) =>
                              updateContent((prev) => ({
                                ...prev,
                                hero: {
                                  ...prev.hero,
                                  [btnKey]: { ...(prev.hero?.[btnKey] || {}), label: e.target.value },
                                },
                              }))
                            }
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Link Destination</label>
                          <input
                            type="text"
                            value={btn.link || ''}
                            onChange={(e) =>
                              updateContent((prev) => ({
                                ...prev,
                                hero: {
                                  ...prev.hero,
                                  [btnKey]: { ...(prev.hero?.[btnKey] || {}), link: e.target.value },
                                },
                              }))
                            }
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>
                      </>
                    );
                  })()}
                </>
              )}

              {/* C. ANCHORS & LEADERSHIP (TEAM) */}
              {(selectedKey === 'team' || selectedKey.startsWith('team.')) && (
                <>
                  {(() => {
                    const isSpecificIndex = selectedKey.includes('.');
                    const idx = isSpecificIndex ? parseInt(selectedKey.split('.')[1]) : 0;
                    const member = (content.team || [])[idx] || (content.team || [])[0] || {};

                    return (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-cyan-400">
                            Editing Member #{idx + 1} of {(content.team || []).length}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (content.team || []).filter((_: any, i: number) => i !== idx);
                              updateContent((prev) => ({ ...prev, team: updated }));
                              setSelectedKey('team');
                              showToast('Removed team member.');
                            }}
                            className="p-1 rounded text-neutral-400 hover:text-rose-500"
                            title="Delete Member"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Full Name</label>
                          <input
                            type="text"
                            value={member.name || ''}
                            onChange={(e) => {
                              const updated = [...(content.team || [])];
                              updated[idx] = { ...updated[idx], name: e.target.value };
                              updateContent((prev) => ({ ...prev, team: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Designation / Role Title</label>
                          <input
                            type="text"
                            value={member.designation || ''}
                            onChange={(e) => {
                              const updated = [...(content.team || [])];
                              updated[idx] = { ...updated[idx], designation: e.target.value };
                              updateContent((prev) => ({ ...prev, team: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Role Hierarchy</label>
                          <select
                            value={member.role || 'core_team'}
                            onChange={(e) => {
                              const updated = [...(content.team || [])];
                              updated[idx] = { ...updated[idx], role: e.target.value };
                              updateContent((prev) => ({ ...prev, team: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          >
                            <option value="director">Director / Patron</option>
                            <option value="advisor">Faculty Advisor</option>
                            <option value="core_team">Core Team Member</option>
                            <option value="lead">Department Lead</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Profile Photo (Upload / URL)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={member.image || member.avatar_ref || ''}
                              onChange={(e) => {
                                const updated = [...(content.team || [])];
                                updated[idx] = { ...updated[idx], image: e.target.value, avatar_ref: e.target.value };
                                updateContent((prev) => ({ ...prev, team: updated }));
                              }}
                              className={`flex-1 rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                                isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
                            />
                            <label className="p-2 rounded-lg bg-[#C01E30] text-white cursor-pointer hover:bg-[#a01828]">
                              <Upload className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    void handleImageUpload(file, (url) => {
                                      const updated = [...(content.team || [])];
                                      updated[idx] = { ...updated[idx], image: url, avatar_ref: url };
                                      updateContent((prev) => ({ ...prev, team: updated }));
                                    });
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">LinkedIn URL</label>
                          <input
                            type="text"
                            value={member.linkedin || ''}
                            onChange={(e) => {
                              const updated = [...(content.team || [])];
                              updated[idx] = { ...updated[idx], linkedin: e.target.value };
                              updateContent((prev) => ({ ...prev, team: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              const newMember = {
                                id: `member-${Date.now()}`,
                                name: 'New Anchor / Lead',
                                designation: 'Department Coordinator',
                                role: 'core_team',
                                image: '/Images/IMG_20250917_122718.jpg',
                                linkedin: 'https://linkedin.com',
                              };
                              updateContent((prev) => ({
                                ...prev,
                                team: [...(prev.team || []), newMember],
                              }));
                              selectLayerAndScroll(`team.${(content.team || []).length}`, 'team');
                              showToast('Added new member.');
                            }}
                            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs"
                          >
                            <UserPlus className="h-3.5 w-3.5 text-cyan-400" />
                            <span>Add Another Team Member</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {/* D. E-SUMMIT FLAGSHIP */}
              {selectedKey === 'summit' && (
                <>
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Conclave Title</label>
                    <input
                      type="text"
                      value={content.summit?.title || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, title: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Conclave Subtitle</label>
                    <input
                      type="text"
                      value={content.summit?.subtitle || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, subtitle: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Dates Notice (e.g. Announcing Soon)</label>
                    <input
                      type="text"
                      value={content.summit?.datesText || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, datesText: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Venue Location</label>
                    <input
                      type="text"
                      value={content.summit?.venue || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, venue: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Summary Paragraph</label>
                    <textarea
                      rows={3}
                      value={content.summit?.summary || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, summary: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </>
              )}

              {/* E. KEYNOTE SPEAKERS */}
              {selectedKey === 'speakers' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-cyan-400">Total Keynote Speakers: {(content.speakers || []).length}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newSpeaker = {
                          id: `speaker-${Date.now()}`,
                          name: 'Distinguished Speaker',
                          designation: 'Founder & CEO',
                          organization: 'Tech Venture',
                          image: '/Past Speakers/Piyush Mishra.jpg',
                          edition: 'TEDx Keynote',
                          category: 'speaker',
                        };
                        updateContent((prev) => ({
                          ...prev,
                          speakers: [newSpeaker, ...(prev.speakers || [])],
                        }));
                        showToast('Added speaker to archive.');
                      }}
                      className="px-2 py-1 rounded bg-[#C01E30] text-white text-[10px] font-bold"
                    >
                      + Add Speaker
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {(content.speakers || []).map((spk: any, i: number) => (
                      <div key={i} className="p-2 rounded-lg border border-white/10 bg-white/5 space-y-1">
                        <div className="flex items-center justify-between">
                          <input
                            type="text"
                            value={spk.name}
                            onChange={(e) => {
                              const updated = [...(content.speakers || [])];
                              updated[i] = { ...updated[i], name: e.target.value };
                              updateContent((prev) => ({ ...prev, speakers: updated }));
                            }}
                            className="font-bold text-xs bg-transparent border-0 outline-none text-white w-36"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (content.speakers || []).filter((_: any, idx: number) => idx !== i);
                              updateContent((prev) => ({ ...prev, speakers: updated }));
                            }}
                            className="text-neutral-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={spk.designation}
                          onChange={(e) => {
                            const updated = [...(content.speakers || [])];
                            updated[i] = { ...updated[i], designation: e.target.value };
                            updateContent((prev) => ({ ...prev, speakers: updated }));
                          }}
                          className="text-[11px] text-neutral-400 bg-transparent border-0 outline-none w-full"
                          placeholder="Designation"
                        />
                        <div className="flex items-center gap-1 pt-1">
                          <input
                            type="text"
                            value={spk.image}
                            onChange={(e) => {
                              const updated = [...(content.speakers || [])];
                              updated[i] = { ...updated[i], image: e.target.value };
                              updateContent((prev) => ({ ...prev, speakers: updated }));
                            }}
                            className="text-[10px] font-mono text-neutral-400 bg-black/30 px-2 py-1 rounded border border-white/10 flex-1"
                            placeholder="Image URL"
                          />
                          <label className="p-1 rounded bg-[#C01E30] text-white cursor-pointer hover:bg-[#a01828]">
                            <Upload className="h-3 w-3" />
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  void handleImageUpload(file, (url) => {
                                    const updated = [...(content.speakers || [])];
                                    updated[i] = { ...updated[i], image: url };
                                    updateContent((prev) => ({ ...prev, speakers: updated }));
                                  });
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* F. ANGEL INVESTORS */}
              {selectedKey === 'investors' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-cyan-400">Total Investors: {(content.investors || []).length}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newInv = {
                          id: `investor-${Date.now()}`,
                          name: 'Angel Partner',
                          designation: 'Managing Director',
                          firm: 'Venture Capital',
                          image: '/Past Speakers/Abhishek kar.jpg',
                        };
                        updateContent((prev) => ({
                          ...prev,
                          investors: [newInv, ...(prev.investors || [])],
                        }));
                        showToast('Added investor.');
                      }}
                      className="px-2 py-1 rounded bg-[#C01E30] text-white text-[10px] font-bold"
                    >
                      + Add Investor
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {(content.investors || []).map((inv: any, i: number) => (
                      <div key={i} className="p-2 rounded-lg border border-white/10 bg-white/5 space-y-1">
                        <div className="flex items-center justify-between">
                          <input
                            type="text"
                            value={inv.name}
                            onChange={(e) => {
                              const updated = [...(content.investors || [])];
                              updated[i] = { ...updated[i], name: e.target.value };
                              updateContent((prev) => ({ ...prev, investors: updated }));
                            }}
                            className="font-bold text-xs bg-transparent border-0 outline-none text-white w-36"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (content.investors || []).filter((_: any, idx: number) => idx !== i);
                              updateContent((prev) => ({ ...prev, investors: updated }));
                            }}
                            className="text-neutral-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={inv.designation || inv.firm}
                          onChange={(e) => {
                            const updated = [...(content.investors || [])];
                            updated[i] = { ...updated[i], designation: e.target.value };
                            updateContent((prev) => ({ ...prev, investors: updated }));
                          }}
                          className="text-[11px] text-neutral-400 bg-transparent border-0 outline-none w-full"
                          placeholder="Firm / Designation"
                        />
                        <div className="flex items-center gap-1 pt-1">
                          <input
                            type="text"
                            value={inv.image || inv.avatar_ref || ''}
                            onChange={(e) => {
                              const updated = [...(content.investors || [])];
                              updated[i] = { ...updated[i], image: e.target.value, avatar_ref: e.target.value };
                              updateContent((prev) => ({ ...prev, investors: updated }));
                            }}
                            className="text-[10px] font-mono text-neutral-400 bg-black/30 px-2 py-1 rounded border border-white/10 flex-1"
                            placeholder="Image URL"
                          />
                          <label className="p-1 rounded bg-[#C01E30] text-white cursor-pointer hover:bg-[#a01828]">
                            <Upload className="h-3 w-3" />
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  void handleImageUpload(file, (url) => {
                                    const updated = [...(content.investors || [])];
                                    updated[i] = { ...updated[i], image: url, avatar_ref: url };
                                    updateContent((prev) => ({ ...prev, investors: updated }));
                                  });
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* G. GRAPHIC POSTER STUDIO */}
              {selectedKey.startsWith('posters.') && (
                <>
                  {(() => {
                    const idx = parseInt(selectedKey.split('.')[1]);
                    const poster: CustomPosterData = (content.customPosters || [])[idx] || {};
                    return (
                      <div className="space-y-3">
                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Poster Headline</label>
                          <input
                            type="text"
                            value={poster.headline || ''}
                            onChange={(e) => {
                              const updated = [...(content.customPosters || [])];
                              updated[idx] = { ...updated[idx], headline: e.target.value };
                              updateContent((prev) => ({ ...prev, customPosters: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Poster Subline</label>
                          <textarea
                            rows={2}
                            value={poster.subline || ''}
                            onChange={(e) => {
                              const updated = [...(content.customPosters || [])];
                              updated[idx] = { ...updated[idx], subline: e.target.value };
                              updateContent((prev) => ({ ...prev, customPosters: updated }));
                            }}
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Background Graphic Image</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={poster.imageUrl || poster.posterImage || ''}
                              onChange={(e) => {
                                const updated = [...(content.customPosters || [])];
                                updated[idx] = { ...updated[idx], imageUrl: e.target.value, posterImage: e.target.value };
                                updateContent((prev) => ({ ...prev, customPosters: updated }));
                              }}
                              placeholder="/Images/poster.jpg"
                              className={`flex-1 rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                                isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
                            />
                            <label className="p-2 rounded-lg bg-[#C01E30] text-white cursor-pointer hover:bg-[#a01828]">
                              <Upload className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    void handleImageUpload(file, (url) => {
                                      const updated = [...(content.customPosters || [])];
                                      updated[idx] = { ...updated[idx], imageUrl: url, posterImage: url };
                                      updateContent((prev) => ({ ...prev, customPosters: updated }));
                                    });
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => applyPosterAsFooter(poster)}
                            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs shadow-md"
                          >
                            <Zap className="h-4 w-4" />
                            <span>Set this Poster as Site Footer</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {/* H. FOOTER */}
              {selectedKey === 'footer' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-white">Custom Poster Footer Enabled</label>
                    <input
                      type="checkbox"
                      checked={Boolean(content.footer?.customPoster?.enabled)}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          footer: {
                            ...(prev.footer || {}),
                            customPoster: {
                              ...(prev.footer?.customPoster || {}),
                              enabled: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-cyan-500 rounded"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Footer Tagline</label>
                    <input
                      type="text"
                      value={content.footer?.tagline || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, footer: { ...prev.footer, tagline: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Official Email</label>
                    <input
                      type="text"
                      value={content.footer?.email || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, footer: { ...prev.footer, email: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. GEOMETRY & SIZING (Figma Box Properties) */}
            <div className="space-y-3 pb-4 border-b border-inherit">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-neutral-400">
                <span>Geometry &amp; Sizing</span>
                <Maximize2 className="h-3.5 w-3.5" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Width (px)</label>
                  <input
                    type="number"
                    value={typeof currentStyles.width === 'number' ? currentStyles.width : 640}
                    onChange={(e) => updateElementStyle(selectedKey, { width: parseInt(e.target.value) || 0 })}
                    className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                      isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Padding Y (px)</label>
                  <input
                    type="number"
                    value={currentStyles.paddingY ?? 32}
                    onChange={(e) => updateElementStyle(selectedKey, { paddingY: parseInt(e.target.value) || 0 })}
                    className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                      isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                    }`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] font-semibold text-neutral-400 mb-1">
                  <span>Corner Radius (px)</span>
                  <span className="font-mono">{currentStyles.borderRadius ?? 16}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="48"
                  value={currentStyles.borderRadius ?? 16}
                  onChange={(e) => updateElementStyle(selectedKey, { borderRadius: parseInt(e.target.value) })}
                  className="w-full accent-[#C01E30]"
                />
              </div>
            </div>

            {/* 3. COLOR & THEME FILLS */}
            <div className="space-y-3 pb-4 border-b border-inherit">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-neutral-400">
                <span>Color &amp; Theme Fills</span>
                <Palette className="h-3.5 w-3.5" />
              </div>

              {/* Swatches */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {['#C01E30', '#0e1015', '#15171e', '#ffffff', '#10b981', '#f59e0b', '#06b6d4', '#6366f1'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateElementStyle(selectedKey, { backgroundColor: c })}
                    style={{ backgroundColor: c }}
                    className="h-6 w-6 rounded-md border border-white/20 shadow-xs hover:scale-110 transition-transform"
                    title={c}
                  />
                ))}
              </div>

              <div>
                <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Custom Background Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={currentStyles.backgroundColor || '#0e1015'}
                    onChange={(e) => updateElementStyle(selectedKey, { backgroundColor: e.target.value })}
                    className="h-8 w-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                  />
                  <input
                    type="text"
                    value={currentStyles.backgroundColor || ''}
                    onChange={(e) => updateElementStyle(selectedKey, { backgroundColor: e.target.value })}
                    placeholder="#HEX or rgb"
                    className={`flex-1 rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                      isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* ── HANDOVER CREDENTIALS MODAL ── */}
      {showHandoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#12151c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold">
                <Key className="h-4 w-4" />
                <span className="text-sm">Developer Access Handover</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowHandoverModal(false);
                  setHandoverStatus('');
                }}
                className="p-1 text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs text-neutral-400 leading-relaxed">
              To pass this developer studio to your successor, update the developer password below and hand over the developer ID (<code className="text-white">developer@edc.acropolis.in</code>) and new password.
            </p>

            <form onSubmit={handlePasswordChange} className="mt-4 space-y-3">
              {handoverStatus && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs font-medium text-neutral-200">
                  {handoverStatus}
                </div>
              )}

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">Current Password</label>
                <input
                  type="password"
                  value={currentDevPassword}
                  onChange={(e) => setCurrentDevPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">New Password for Successor</label>
                <input
                  type="password"
                  value={newDevPassword}
                  onChange={(e) => setNewDevPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmDevPassword}
                  onChange={(e) => setConfirmDevPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHandoverModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all"
                >
                  Update Credentials
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── TOAST NOTIFICATION ── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-cyan-500/40 bg-[#12151c]/95 px-4 py-3 text-xs font-bold text-white shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
