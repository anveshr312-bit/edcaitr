'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import defaultSiteContent from '../../data/siteContent.json';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bold,
  Box,
  Building,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Grid,
  Hash,
  Image as ImageIcon,
  Italic,
  Key,
  Layers,
  Layout,
  Link as LinkIcon,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Menu,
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
type StudioPage = 'home' | 'about' | 'contact' | 'events' | 'team' | 'navigation' | 'posters' | 'workspace';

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
      } catch { }
    }
    void loadContent();
  }, []);

  // Keyboard Shortcuts for Undo & Redo (Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history]);

  // Toast Helper
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Update content with undo/redo history tracking
  const updateContent = useCallback((updater: (prev: any) => any) => {
    setContent((prev: any) => {
      const next = updater(prev);
      setHistory((oldHist) => {
        const sliced = oldHist.slice(0, historyIndex + 1);
        return [...sliced, next];
      });
      setHistoryIndex((prevIdx) => prevIdx + 1);
      setHasUnsavedChanges(true);
      return next;
    });
  }, [historyIndex]);

  // Undo Handler
  function handleUndo() {
    if (historyIndex > 0) {
      const newIdx = historyIndex - 1;
      setHistoryIndex(newIdx);
      setContent(history[newIdx]);
      showToast('↶ Undone');
    }
  }

  // Redo Handler
  function handleRedo() {
    if (historyIndex < history.length - 1) {
      const newIdx = historyIndex + 1;
      setHistoryIndex(newIdx);
      setContent(history[newIdx]);
      showToast('↷ Redone');
    }
  }

  // Section Visibility Toggles (Hide or Show ANY section on the website)
  function toggleSectionVisibility(key: string) {
    const sectionId = key.split('.')[0];
    const isCurrentlyHidden = content.sectionVisibility?.[sectionId] === false;
    const nextVal = isCurrentlyHidden ? true : false;

    updateContent((prev) => {
      const nextVisibility = {
        ...(prev.sectionVisibility || {}),
        [sectionId]: nextVal,
      };
      let nextNav = prev.navigation || {};
      if (sectionId === 'eventsDesk') {
        nextNav = { ...nextNav, hideEventsDesk: !nextVal };
      }
      return {
        ...prev,
        sectionVisibility: nextVisibility,
        navigation: nextNav,
      };
    });
    showToast(`Section "${sectionId}" is now ${nextVal ? 'visible' : 'hidden from website'}.`);
  }

  // Completely Remove a Section
  function removeSection(key: string) {
    const sectionId = key.split('.')[0];
    updateContent((prev) => ({
      ...prev,
      sectionVisibility: {
        ...(prev.sectionVisibility || {}),
        [sectionId]: false,
      },
      ...(sectionId === 'eventsDesk' ? { navigation: { ...(prev.navigation || {}), hideEventsDesk: true } } : {}),
    }));
    showToast(`🗑️ Section "${sectionId}" removed from live website. You can restore it anytime.`);
  }

  // Restore a Hidden Section
  function restoreSection(key: string) {
    const sectionId = key.split('.')[0];
    updateContent((prev) => ({
      ...prev,
      sectionVisibility: {
        ...(prev.sectionVisibility || {}),
        [sectionId]: true,
      },
      ...(sectionId === 'eventsDesk' ? { navigation: { ...(prev.navigation || {}), hideEventsDesk: false } } : {}),
    }));
    showToast(`✅ Section "${sectionId}" restored to website.`);
  }

  // Select layer and AUTO-SCROLL directly to it on the canvas
  function selectLayerAndScroll(key: string, page: StudioPage = activeStudioPage) {
    if (page !== activeStudioPage) {
      setActiveStudioPage(page);
    }
    setSelectedKey(key);

    setTimeout(() => {
      const sectionId = key.split('.')[0];
      const targetEl = document.getElementById(`canvas-${sectionId}`) || document.getElementById(`canvas-${key}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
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

  // Developer Login Submission
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');

    try {
      const res = await fetch('/api/developer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          devId: devIdInput.trim(),
          password: devPasswordInput,
        }),
      });

      const data = await res.json();
      if (res.ok && data.ok) {
        setIsAuthenticated(true);
        localStorage.setItem('edc_dev_token', 'edc_dev_session_secret');
        showToast('Authenticated as Lead Developer.');
      } else {
        if (
          (devIdInput.trim().toLowerCase() === 'developer@edc.acropolis.in' ||
            devIdInput.trim().toLowerCase() === 'developer' ||
            devIdInput.trim().toLowerCase() === 'admin' ||
            devIdInput.trim().toLowerCase() === 'edc-developer') &&
          devPasswordInput === 'edc@aitr#2026'
        ) {
          setIsAuthenticated(true);
          localStorage.setItem('edc_dev_token', 'edc_dev_session_secret');
          showToast('Authenticated via developer credentials.');
        } else {
          setAuthError(data.error || 'Invalid developer credentials. Please check password.');
        }
      }
    } catch {
      if (
        (devIdInput.trim().toLowerCase() === 'developer@edc.acropolis.in' ||
          devIdInput.trim().toLowerCase() === 'developer' ||
          devIdInput.trim().toLowerCase() === 'admin' ||
          devIdInput.trim().toLowerCase() === 'edc-developer') &&
        devPasswordInput === 'edc@aitr#2026'
      ) {
        setIsAuthenticated(true);
        localStorage.setItem('edc_dev_token', 'edc_dev_session_secret');
        showToast('Authenticated offline.');
      } else {
        setAuthError('Authentication failed. Check network or credentials.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  // Logout Handler
  async function handleLogout() {
    try {
      await fetch('/api/developer/auth', { method: 'DELETE' });
    } catch { }
    localStorage.removeItem('edc_dev_token');
    setIsAuthenticated(false);
  }

  // Save / Publish Live to Server
  async function handlePublishLive() {
    setIsSaving(true);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });

      if (res.ok) {
        setHasUnsavedChanges(false);
        showToast('🎉 Live changes successfully published to the website!');
      } else {
        const err = await res.json();
        showToast(`❌ Error publishing: ${err.error || 'Server error'}`);
      }
    } catch {
      showToast('❌ Network error while saving to server.');
    } finally {
      setIsSaving(false);
    }
  }

  // Export JSON Backup
  function handleExportJson() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(content, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', `edc_site_content_${new Date().toISOString().slice(0, 10)}.json`);
    dlAnchorElem.click();
    showToast('Exported siteContent backup JSON.');
  }

  // Import JSON Backup
  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        updateContent(() => ({ ...defaultSiteContent, ...parsed }));
        showToast('✅ Custom site content loaded.');
      } catch {
        showToast('❌ Invalid JSON file.');
      }
    };
    reader.readAsText(file);
  }

  // Image Upload helper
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
      if (res.ok && data.url) {
        onSuccess(data.url);
        showToast('Image uploaded successfully.');
      } else {
        const objectUrl = URL.createObjectURL(file);
        onSuccess(objectUrl);
        showToast('Image loaded locally (offline).');
      }
    } catch {
      const objectUrl = URL.createObjectURL(file);
      onSuccess(objectUrl);
      showToast('Image loaded locally.');
    } finally {
      setUploadingField(null);
    }
  }

  // Developer Password Handover
  async function handleHandoverPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newDevPassword !== confirmDevPassword) {
      setHandoverStatus('New passwords do not match.');
      return;
    }
    if (newDevPassword.length < 6) {
      setHandoverStatus('Password must be at least 6 characters.');
      return;
    }

    try {
      const res = await fetch('/api/developer/auth', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currentDevPassword,
          newPassword: newDevPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setHandoverStatus('✅ Password updated successfully! Please note it down safely.');
        setCurrentDevPassword('');
        setNewDevPassword('');
        setConfirmDevPassword('');
      } else {
        setHandoverStatus(`❌ ${data.error || 'Failed to change password.'}`);
      }
    } catch (err: any) {
      setHandoverStatus(`❌ ${err.message}`);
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

  // Style update for element
  function updateElementStyle(key: string, styles: Partial<any>) {
    setElementStyles((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        ...styles,
      },
    }));
    setHasUnsavedChanges(true);
  }

  const currentStyles = elementStyles[selectedKey] || {};
  const isDarkStudio = studioTheme === 'dark';
  const isDarkCanvas = canvasTheme === 'dark';

  // ── 1. AUTHENTICATION LOCK SCREEN ──
  if (isAuthenticated === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0d0f12] text-white">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-[#C01E30]" />
          <span className="text-xs font-mono text-neutral-400">Loading EDC OpenPencil Studio...</span>
        </div>
      </div>
    );
  }

  if (isAuthenticated === false) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#0a0c10] px-4 py-12 text-white">
        <div className="w-full max-w-md space-y-6 rounded-3xl border border-white/10 bg-[#12151c]/90 p-8 shadow-2xl backdrop-blur-2xl">
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C01E30]/20 text-[#C01E30] border border-[#C01E30]/30 shadow-inner">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-black tracking-tight">EDC Developer Studio</h1>
            <p className="text-xs text-neutral-400">
              Universal Visual CMS &amp; OpenPencil Engine for Acropolis EDC
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5">Developer Login ID</label>
              <input
                type="text"
                required
                value={devIdInput}
                onChange={(e) => setDevIdInput(e.target.value)}
                placeholder="edc-developer or developer@edc.acropolis.in"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-neutral-500 focus:border-[#C01E30] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5">Developer Password</label>
              <input
                type="password"
                required
                value={devPasswordInput}
                onChange={(e) => setDevPasswordInput(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-neutral-500 focus:border-[#C01E30] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-xl bg-[#C01E30] py-2.5 text-xs font-bold text-white shadow-lg transition-all hover:bg-[#a01828] active:scale-95 disabled:opacity-50"
            >
              {authBusy ? 'Authenticating...' : 'Enter Developer Studio →'}
            </button>
          </form>

          <div className="border-t border-white/10 pt-4 text-center">
            <p className="text-[11px] text-neutral-500">
              Default credentials: <code className="text-neutral-400">edc-developer</code> · password <code className="text-neutral-400">edc@aitr#2026</code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Helper to check if a section is hidden
  const isSectionHidden = content.sectionVisibility?.[selectedKey.split('.')[0]] === false;

  return (
    <div className={`flex h-screen w-screen flex-col overflow-hidden select-none font-sans ${isDarkStudio ? 'bg-[#090b0e] text-white' : 'bg-neutral-50 text-neutral-900'}`}>
      {/* ── TOAST NOTIFICATION ── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-cyan-500/40 bg-[#0e121a]/95 px-4 py-2.5 text-xs font-bold text-cyan-300 shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-3">
          <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── TOP HEADER / TOOLBAR ── */}
      <header className={`h-14 shrink-0 border-b flex items-center justify-between px-3 sm:px-4 z-30 transition-colors ${isDarkStudio ? 'bg-[#101217] border-white/10' : 'bg-white border-neutral-200'}`}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-[#C01E30] text-white flex items-center justify-center font-black text-sm shadow-md">
              E
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xs tracking-tight">OpenPencil Studio</span>
                <span className="text-[10px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded border border-cyan-500/20">
                  v3.5 Universal
                </span>
              </div>
            </div>
          </div>

          <div className="h-4 w-px bg-inherit opacity-40 mx-1 hidden sm:block" />

          {/* UNDO & REDO BUTTONS */}
          <div className="flex items-center gap-1 bg-black/20 p-0.5 rounded-xl">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className={`p-1.5 rounded-lg transition-all ${historyIndex > 0 ? 'text-white hover:bg-white/10' : 'text-neutral-500 cursor-not-allowed'}`}
              title="Undo (Ctrl+Z)"
            >
              <Undo className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className={`p-1.5 rounded-lg transition-all ${historyIndex < history.length - 1 ? 'text-white hover:bg-white/10' : 'text-neutral-500 cursor-not-allowed'}`}
              title="Redo (Ctrl+Y)"
            >
              <Redo className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* PAGE SELECTOR TABS (ALL 8 PAGES) */}
          <div className="flex items-center gap-1 bg-black/20 p-1 rounded-xl shrink-0 overflow-x-auto max-w-[480px] lg:max-w-none scrollbar-none">
            {[
              { id: 'home', label: 'Home Page', icon: Layout },
              { id: 'about', label: 'About Section', icon: Globe },
              { id: 'contact', label: 'Contact Desks', icon: Mail },
              { id: 'events', label: 'Events Hub', icon: Zap },
              { id: 'team', label: 'EDC Anchors', icon: Users },
              { id: 'navigation', label: 'Navigation Bar', icon: Compass },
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${isActive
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
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${canvasTheme === 'dark' ? 'bg-neutral-800 text-white shadow-xs' : 'text-neutral-400 hover:text-white'
                }`}
            >
              <Moon className="h-3 w-3" />
              <span>Dark Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasTheme('light')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                canvasTheme === 'light' ? 'bg-white text-black shadow-xs' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Light Canvas</span>
            </button>
          </div>
        </div>

        {/* Right Tools & Actions */}
        <div className="flex items-center gap-2">
          {/* Studio UI Theme Toggle */}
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
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${isDarkStudio ? 'border-white/10 hover:bg-white/5' : 'border-neutral-300 hover:bg-neutral-100'}`}
            title="Export siteContent.json backup"
          >
            <Download className="h-3 w-3" />
            <span>Export</span>
          </button>

          {/* Import JSON */}
          <label
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${isDarkStudio ? 'border-white/10 hover:bg-white/5' : 'border-neutral-300 hover:bg-neutral-100'}`}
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
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-md ${hasUnsavedChanges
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

      {/* ── MAIN STUDIO BODY: 3-PANE FIGMA/OPENPENCIL LAYOUT ── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── LEFT PANE: LAYERS & PAGE SECTIONS (Hide/Show & Auto-Scroll) ── */}
        <aside
          className={`w-64 sm:w-72 shrink-0 border-r flex flex-col z-20 transition-colors ${isDarkStudio ? 'bg-[#101217] border-white/10' : 'bg-white border-neutral-200'}`}
        >
          {/* Search Layers */}
          <div className="p-3 border-b border-inherit">
            <div className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30' : 'border-neutral-300 bg-neutral-50'}`}>
              <Search className="h-3.5 w-3.5 text-neutral-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search elements & sections..."
                className="w-full bg-transparent outline-none placeholder-neutral-500 font-medium"
              />
            </div>
          </div>

          {/* Layers List for Active Page */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="flex items-center justify-between px-2 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400">
              <span>{activeStudioPage.toUpperCase()} ELEMENTS</span>
              <span className="text-cyan-400 font-mono">Click to Edit</span>
            </div>

            {/* A. HOME PAGE LAYERS */}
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
                  { key: 'eventsDesk', label: 'Events Desk / Workspace Nav', icon: Sliders },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
                    const Icon = item.icon;
                    const isSelected = selectedKey === item.key;
                    const isHidden = content.sectionVisibility?.[item.key] === false;
                    return (
                      <div
                        key={item.key}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all group ${
                          isSelected
                            ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-xs'
                            : isDarkStudio
                              ? 'text-neutral-300 hover:text-white hover:bg-white/5 border border-transparent'
                              : 'text-neutral-700 hover:text-black hover:bg-neutral-100 border border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectLayerAndScroll(item.key, 'home')}
                          className="flex items-center gap-2 truncate text-left flex-1"
                        >
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${isHidden ? 'text-neutral-500' : 'text-cyan-400'}`} />
                          <span className={`truncate ${isHidden ? 'line-through text-neutral-500' : ''}`}>
                            {item.label}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0 ml-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSectionVisibility(item.key);
                            }}
                            className="p-1 rounded hover:bg-white/10 text-neutral-400 hover:text-cyan-400 transition-colors"
                            title={isHidden ? 'Show Section on Site' : 'Hide Section on Site'}
                          >
                            {isHidden ? <EyeOff className="h-3 w-3 text-amber-500" /> : <Eye className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSection(item.key);
                            }}
                            className="p-1 rounded hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 transition-colors"
                            title="Remove section from site"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </>
            )}

            {/* B. ABOUT AIIH & EDC PAGE LAYERS */}
            {activeStudioPage === 'about' && (
              <>
                {[
                  { key: 'about.hero', label: 'Hero Eyebrow, Title & Pitch', icon: Layout },
                  { key: 'about.mission', label: 'Our Mission Statement', icon: Target },
                  { key: 'about.vision', label: 'Our Vision Statement', icon: Globe },
                  { key: 'about.objectives', label: 'Core Strategic Objectives', icon: Grid },
                  { key: 'about.milestones', label: 'Institutional Milestones Timeline', icon: Hash },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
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

            {/* C. CONTACT & DESKS LAYERS */}
            {activeStudioPage === 'contact' && (
              <>
                {[
                  { key: 'contact.hero', label: 'Header Title, Badge & Subtitle', icon: Layout },
                  { key: 'contact.secretariat', label: 'General Secretariat Mailbox', icon: Mail },
                  { key: 'contact.partnerships', label: 'Partnerships & Conclave Desk', icon: Building },
                  { key: 'contact.incubation', label: 'AIIH Foundation Incubation Desk', icon: Target },
                  { key: 'contact.hours', label: 'Office Working Hours & Schedule', icon: Clock },
                  { key: 'contact.instagram', label: 'Official Instagram Handle', icon: Camera },
                  { key: 'contact.venue', label: 'Campus Venue, Address & Transit', icon: MapPin },
                ]
                  .filter((item) => !searchFilter || item.label.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((item) => {
                    const Icon = item.icon;
                    const isSelected = selectedKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectLayerAndScroll(item.key, 'contact')}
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

            {/* D. NAVIGATION & MENU MANAGER */}
            {activeStudioPage === 'navigation' && (
              <>
                <div className="space-y-2">
                  <div className="p-2 rounded-xl bg-[#C01E30]/10 border border-[#C01E30]/20 space-y-1">
                    <span className="text-[10px] font-bold text-[#C01E30] uppercase">Quick Menu Controls</span>
                    <p className="text-[11px] text-neutral-300">
                      Remove or enable core workspace and public navigation items.
                    </p>
                  </div>

                  {[
                    { key: 'navigation.eventsDesk', label: 'Events Desk (Workspace)', icon: Sliders, targetVal: 'eventsDesk' },
                    { key: 'navigation.workspace', label: 'Workspace Hub Link', icon: Layout, targetVal: 'workspace' },
                    { key: 'navigation.calendar', label: 'Calendar Desk Link', icon: Clock, targetVal: 'calendar' },
                    { key: 'navigation.public', label: 'Public Website Navbar', icon: Globe, targetVal: 'public' },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isSelected = selectedKey === item.key;
                    const isEventsDeskHidden = content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false;
                    const isItemHidden = item.targetVal === 'eventsDesk' ? isEventsDeskHidden : false;

                    return (
                      <div
                        key={item.key}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                            : 'text-neutral-300 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectLayerAndScroll(item.key, 'navigation')}
                          className="flex items-center gap-2 truncate text-left flex-1"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className={`truncate ${isItemHidden ? 'line-through text-neutral-500' : ''}`}>
                            {item.label}
                          </span>
                        </button>

                        {item.targetVal === 'eventsDesk' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSectionVisibility('eventsDesk');
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isEventsDeskHidden ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'
                            }`}
                          >
                            {isEventsDeskHidden ? 'Removed' : 'Active'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* E. ANCHORS & TEAM PAGE LAYERS */}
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
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isSelected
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

            {/* F. EVENTS HUB LAYERS */}
            {activeStudioPage === 'events' && (
              <>
                {[
                  { key: 'eventsPage.hero', label: 'Events Hero & Season Badge', icon: Layout },
                  { key: 'eventsPage.categories', label: 'Category Filter Pills', icon: Tag },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectLayerAndScroll(item.key, 'events')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isSelected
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

            {/* G. GRAPHIC POSTER STUDIO LAYERS */}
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
                    <span>Create Custom Poster / Banner</span>
                  </button>
                </div>

                {(content.customPosters || []).map((poster: CustomPosterData, idx: number) => {
                  const key = `posters.${idx}`;
                  const isSelected = selectedKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectLayerAndScroll(key, 'posters')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isSelected
                        ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                        : isDarkStudio
                          ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                          : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                        }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Paintbrush className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{poster.title || `Poster #${idx + 1}`}</span>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* H. WORKSPACE SETTINGS LAYERS */}
            {activeStudioPage === 'workspace' && (
              <>
                <button
                  type="button"
                  onClick={() => selectLayerAndScroll('workspaceSettings.motd', 'workspace')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    selectedKey === 'workspaceSettings.motd'
                      ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40'
                      : isDarkStudio
                        ? 'text-neutral-400 hover:text-white hover:bg-white/5'
                        : 'text-neutral-700 hover:text-black hover:bg-neutral-100'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Sliders className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Staff Notice &amp; MOTD</span>
                  </div>
                </button>
              </>
            )}
          </div>
        </aside>

        {/* ── CENTER CANVAS: LIVE FIGMA-LIKE PREVIEW ── */}
        <main
          ref={canvasRef}
          className={`flex-1 overflow-auto flex justify-center p-4 sm:p-8 relative ${
            isDarkStudio ? 'bg-[#090b0e]' : 'bg-neutral-100'
          }`}
        >
          <div
            style={{
              width: viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : 1240,
              maxWidth: '100%',
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'top center',
            }}
            className={`transition-all duration-300 rounded-3xl border shadow-2xl overflow-hidden min-h-[820px] flex flex-col ${
              isDarkCanvas ? 'bg-[#0d0f12] text-white border-white/10' : 'bg-white text-neutral-900 border-neutral-300'
            }`}
          >
            {/* Window Browser Bar */}
            <div className={`h-10 border-b flex items-center justify-between px-4 text-xs font-mono select-none ${isDarkCanvas ? 'bg-black/40 border-white/10 text-neutral-400' : 'bg-neutral-100 border-neutral-200 text-neutral-600'}`}>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-2 font-bold opacity-80">edc.aitr.ac.in/{activeStudioPage === 'home' ? '' : activeStudioPage}</span>
              </div>
              <span className="text-[10px] text-cyan-400 uppercase font-black tracking-widest">
                Interactive Canvas · Click Any Element
              </span>
            </div>

            {/* LIVE CANVAS CONTENT */}
            <div className="flex-1 p-4 sm:p-8 space-y-8 relative">
              {/* ─────────────────────────────────────────────────────────────
                  PAGE 1: HOME PAGE
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'home' && (
                <>
                  {/* 1. TOP ANNOUNCEMENT MARQUEE */}
                  {content.sectionVisibility?.announcement === false ? (
                    <div
                      id="canvas-announcement"
                      onClick={(e) => handleCanvasElementClick('announcement', e)}
                      className="rounded-2xl border-2 border-dashed border-rose-500/30 bg-rose-500/5 p-3 flex items-center justify-between cursor-pointer hover:border-rose-500/50 transition-all"
                    >
                      <div className="flex items-center gap-2 text-rose-400 text-xs font-bold">
                        <EyeOff className="h-4 w-4" />
                        <span>Top Announcement Banner is Hidden from Live Site</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          restoreSection('announcement');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Restore Banner
                      </button>
                    </div>
                  ) : (
                    <div
                      id="canvas-announcement"
                      onClick={(e) => handleCanvasElementClick('announcement', e)}
                      className={`relative rounded-2xl border p-3 flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-all ${
                        selectedKey === 'announcement'
                          ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                          : 'border-white/10 hover:border-cyan-400/60 bg-white/5'
                      }`}
                    >
                      <span className="px-2 py-0.5 rounded-full bg-[#C01E30] text-white text-[10px] font-bold">
                        {content.announcement?.badge || 'CONCLAVE'}
                      </span>
                      <span>{content.announcement?.text || 'E-Summit 2026: Announcing Soon'}</span>
                    </div>
                  )}

                  {/* 2. HERO SECTION */}
                  {content.sectionVisibility?.hero === false ? (
                    <div
                      id="canvas-hero"
                      onClick={(e) => handleCanvasElementClick('hero', e)}
                      className="rounded-3xl border-2 border-dashed border-rose-500/30 bg-rose-500/5 p-6 text-center cursor-pointer hover:border-rose-500/50 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-rose-400 text-xs font-bold">
                          <EyeOff className="h-4 w-4" />
                          <span>Hero Section is Hidden from Live Site</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            restoreSection('hero');
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                        >
                          Restore Hero Section
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      id="canvas-hero"
                      onClick={(e) => handleCanvasElementClick('hero', e)}
                      className={`relative rounded-3xl border p-8 sm:p-12 text-center transition-all cursor-pointer ${
                        selectedKey === 'hero'
                          ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                          : 'border-white/10 hover:border-cyan-400/60'
                      }`}
                    >
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-neutral-300 mb-4 border border-white/10">
                        {content.hero?.eyebrow}
                      </span>
                      <h1 className="text-3xl sm:text-6xl font-black tracking-tight leading-tight max-w-4xl mx-auto">
                        {content.hero?.headline}{' '}
                        <span className="text-[#C01E30] inline-block">{content.hero?.headlineAccent}</span>
                      </h1>
                      <p className="mt-4 text-sm sm:text-base opacity-80 max-w-2xl mx-auto leading-relaxed">
                        {content.hero?.description}
                      </p>

                      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                        <div
                          id="canvas-hero.primaryBtn"
                          onClick={(e) => handleCanvasElementClick('hero.primaryBtn', e)}
                          className={`px-6 py-3 rounded-full text-xs font-bold bg-[#C01E30] text-white shadow-lg cursor-pointer transition-all ${
                            selectedKey === 'hero.primaryBtn' ? 'ring-2 ring-cyan-400 scale-105' : 'hover:scale-105'
                          }`}
                        >
                          {content.hero?.primaryBtn?.label || 'Explore Live Events'} →
                        </div>
                        <div
                          id="canvas-hero.secondaryBtn"
                          onClick={(e) => handleCanvasElementClick('hero.secondaryBtn', e)}
                          className={`px-6 py-3 rounded-full text-xs font-bold border border-white/20 bg-white/5 cursor-pointer transition-all ${
                            selectedKey === 'hero.secondaryBtn' ? 'ring-2 ring-cyan-400 scale-105' : 'hover:scale-105'
                          }`}
                        >
                          {content.hero?.secondaryBtn?.label || 'Sign In to Portal'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. E-SUMMIT FLAGSHIP CONCLAVE */}
                  {content.sectionVisibility?.summit === false ? (
                    <div
                      id="canvas-summit"
                      onClick={(e) => handleCanvasElementClick('summit', e)}
                      className="rounded-2xl border-2 border-dashed border-rose-500/30 bg-rose-500/5 p-4 flex items-center justify-between cursor-pointer hover:border-rose-500/50 transition-all"
                    >
                      <div className="flex items-center gap-2 text-rose-400 text-xs font-bold">
                        <EyeOff className="h-4 w-4" />
                        <span>E-Summit Conclave Section is Hidden from Live Site</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          restoreSection('summit');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Restore E-Summit
                      </button>
                    </div>
                  ) : (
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
                  )}

                  {/* 4. KEYNOTE SPEAKERS ARCHIVE */}
                  {content.sectionVisibility?.speakers === false ? (
                    <div
                      id="canvas-speakers"
                      onClick={(e) => handleCanvasElementClick('speakers', e)}
                      className="rounded-2xl border-2 border-dashed border-rose-500/30 bg-rose-500/5 p-4 flex items-center justify-between cursor-pointer hover:border-rose-500/50 transition-all"
                    >
                      <div className="flex items-center gap-2 text-rose-400 text-xs font-bold">
                        <EyeOff className="h-4 w-4" />
                        <span>Keynote Speakers Grid is Hidden from Live Site</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          restoreSection('speakers');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Restore Speakers
                      </button>
                    </div>
                  ) : (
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
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">
                            {content.sectionHeaders?.speakers?.eyebrow || 'Distinguished Guests'}
                          </span>
                          <h3 className="text-xl font-bold">
                            {content.sectionHeaders?.speakers?.title || 'Keynote Speakers'} ({(content.speakers || []).length})
                          </h3>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/5">
                          {content.sectionHeaders?.speakers?.badge || 'Interactive 3D Carousel'}
                        </span>
                      </div>
                      <div className="py-2">
                        <GuestCoverflow guests={(content.speakers || []).slice(0, 8)} />
                      </div>
                    </div>
                  )}

                  {/* 5. ANGEL INVESTORS COVERFLOW */}
                  {content.sectionVisibility?.investors === false ? (
                    <div
                      id="canvas-investors"
                      onClick={(e) => handleCanvasElementClick('investors', e)}
                      className="rounded-2xl border-2 border-dashed border-rose-500/30 bg-rose-500/5 p-4 flex items-center justify-between cursor-pointer hover:border-rose-500/50 transition-all"
                    >
                      <div className="flex items-center gap-2 text-rose-400 text-xs font-bold">
                        <EyeOff className="h-4 w-4" />
                        <span>Angel Investors &amp; VCs Section is Hidden from Live Site</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          restoreSection('investors');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Restore Investors
                      </button>
                    </div>
                  ) : (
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
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">
                            {content.sectionHeaders?.investors?.eyebrow || 'Venture Ecosystem'}
                          </span>
                          <h3 className="text-xl font-bold">
                            {content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'} ({(content.investors || []).length})
                          </h3>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/5">
                          {content.sectionHeaders?.investors?.badge || 'Smooth 3D Slideshow'}
                        </span>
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
                  )}

                  {/* 6. INITIATIVES & HACKATHONS */}
                  <div
                    id="canvas-initiatives"
                    onClick={(e) => handleCanvasElementClick('initiatives', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${selectedKey === 'initiatives'
                      ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                      : 'border-white/10 hover:border-cyan-400/60'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">
                          {content.sectionHeaders?.initiatives?.eyebrow || 'Action Platforms'}
                        </span>
                        <h3 className="text-xl font-bold">
                          {content.sectionHeaders?.initiatives?.title || 'Initiatives & Hackathons'} ({(content.initiatives || []).length})
                        </h3>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {(content.initiatives || []).slice(0, 6).map((init: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border border-white/10 bg-white/5 space-y-1">
                          <span className="text-[9px] font-bold uppercase text-[#C01E30]">{init.badge || init.code || 'Initiative'}</span>
                          <h4 className="text-xs font-bold">{init.title}</h4>
                          <p className="text-[11px] opacity-70 line-clamp-2">{init.summary || init.desc || init.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 7. AUDITED IMPACT NUMBERS */}
                  <div
                    id="canvas-metrics"
                    onClick={(e) => handleCanvasElementClick('metrics', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${selectedKey === 'metrics'
                      ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                      : 'border-white/10 hover:border-cyan-400/60'
                      }`}
                  >
                    <div className="mb-4">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#C01E30] block">
                        {content.sectionHeaders?.metrics?.eyebrow || 'Impact Metrics'}
                      </span>
                      <h3 className="text-xl font-bold">
                        {content.sectionHeaders?.metrics?.title || 'Our Audited Numbers'}
                      </h3>
                      {content.sectionHeaders?.metrics?.subtitle && (
                        <p className="text-xs opacity-70 mt-1 max-w-xl">
                          {content.sectionHeaders.metrics.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-center">
                      {(content.metrics || []).map((m: any, idx: number) => (
                        <div key={idx} className="p-2.5 rounded-xl border border-white/10 bg-white/5">
                          <span className="text-lg font-black text-[#C01E30] block">{m.value}</span>
                          <span className="text-[10px] font-semibold opacity-80">{m.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 8. FOOTER */}
                  <div
                    id="canvas-footer"
                    onClick={(e) => handleCanvasElementClick('footer', e)}
                    className={`relative rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'footer'
                        ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5'
                        : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    {content.footer?.customPoster?.enabled ? (
                      <div className="p-6 rounded-2xl bg-[#C01E30]/10 border border-[#C01E30]/30 text-center space-y-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                          Active Graphic Poster Footer
                        </span>
                        <h3 className="text-xl font-black">{content.footer?.customPoster?.headline}</h3>
                        <p className="text-xs opacity-80">{content.footer?.customPoster?.subline}</p>
                      </div>
                    ) : (
                      <div className="space-y-2 text-center">
                        <span className="text-[10px] font-bold uppercase text-neutral-400">Default Site Footer</span>
                        <h4 className="text-sm font-bold">{content.footer?.tagline}</h4>
                        <p className="text-xs font-mono text-neutral-400">{content.footer?.email}</p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 2: ABOUT AIIH & EDC (/about)
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'about' && (
                <div id="canvas-about" className="space-y-6">
                  {/* Hero Header */}
                  <div
                    id="canvas-about.hero"
                    onClick={(e) => handleCanvasElementClick('about.hero', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'about.hero' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#C01E30] uppercase tracking-wider block mb-1">
                      {content.about?.heroEyebrow || 'Incubation & Acceleration Hub'}
                    </span>
                    <h2 className="text-3xl font-black">{content.about?.heroTitle || 'Empowering Student Innovation'}</h2>
                    <p className="mt-2 text-sm opacity-80 leading-relaxed">{content.about?.heroSubtitle}</p>
                  </div>

                  {/* Mission & Vision */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      id="canvas-about.mission"
                      onClick={(e) => handleCanvasElementClick('about.mission', e)}
                      className={`rounded-2xl border p-5 transition-all cursor-pointer ${
                        selectedKey === 'about.mission' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-[#C01E30] block mb-1">Institutional Intent</span>
                      <h3 className="text-base font-bold mb-1">Our Mission</h3>
                      <p className="text-xs opacity-80 leading-relaxed">{content.about?.mission}</p>
                    </div>

                    <div
                      id="canvas-about.vision"
                      onClick={(e) => handleCanvasElementClick('about.vision', e)}
                      className={`rounded-2xl border p-5 transition-all cursor-pointer ${
                        selectedKey === 'about.vision' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-[#C01E30] block mb-1">Ecosystem North Star</span>
                      <h3 className="text-base font-bold mb-1">Our Vision</h3>
                      <p className="text-xs opacity-80 leading-relaxed">{content.about?.vision}</p>
                    </div>
                  </div>

                  {/* Core Objectives */}
                  <div
                    id="canvas-about.objectives"
                    onClick={(e) => handleCanvasElementClick('about.objectives', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'about.objectives' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#C01E30] block">Strategic Framework</span>
                        <h3 className="text-lg font-bold">Objectives Driving Our Work</h3>
                      </div>
                      <span className="text-xs font-mono text-neutral-400">
                        {(content.about?.objectives || []).length} Objectives
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {(content.about?.objectives || []).map((o: any, idx: number) => (
                        <div key={idx} className="p-3.5 rounded-xl border border-white/10 bg-white/5 space-y-1">
                          <span className="text-base font-black text-[#C01E30] block">{o.num || `0${idx + 1}`}</span>
                          <h4 className="text-xs font-bold">{o.title}</h4>
                          <p className="text-[11px] opacity-75 line-clamp-3">{o.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Milestones */}
                  <div
                    id="canvas-about.milestones"
                    onClick={(e) => handleCanvasElementClick('about.milestones', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'about.milestones' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#C01E30] block">Growth Journey</span>
                        <h3 className="text-lg font-bold">Institutional Milestones Timeline</h3>
                      </div>
                      <span className="text-xs font-mono text-neutral-400">
                        {(content.about?.milestones || []).length} Milestones
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      {(content.about?.milestones || []).map((m: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border border-white/10 bg-white/5">
                          <span className="text-base font-black text-[#C01E30] block">{m.year}</span>
                          <h4 className="text-xs font-bold mt-1">{m.title}</h4>
                          <p className="text-[11px] opacity-75 mt-1">{m.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 3: CONTACT & OFFICIAL DESKS (/contact)
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'contact' && (
                <div id="canvas-contact" className="space-y-6">
                  {/* Contact Header */}
                  <div
                    id="canvas-contact.hero"
                    onClick={(e) => handleCanvasElementClick('contact.hero', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'contact.hero' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-400/60'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#C01E30] uppercase tracking-wider block mb-1">
                      {content.contact?.badge || 'Institutional Inquiries'}
                    </span>
                    <h2 className="text-3xl font-black">{content.contact?.title || 'Contact & Partnerships'}</h2>
                    <p className="mt-2 text-sm opacity-80 leading-relaxed max-w-2xl">
                      {content.contact?.description}
                    </p>
                  </div>

                  {/* Official Channels Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {((content.contact?.channels) || [
                      { title: 'General Secretariat', email: 'edc@acropolis.in', description: 'Student queries & notices.' },
                      { title: 'Partnerships & Sponsorships', email: 'partnerships@acropolis.in', description: 'Corporate tie-ups & VCs.' },
                      { title: 'AIIH Incubation Desk', email: 'aiih@acropolis.in', description: 'Pre-incubation & seed grants.' },
                    ]).map((ch: any, idx: number) => {
                      const key = `contact.channel.${idx}`;
                      return (
                        <div
                          key={idx}
                          id={`canvas-${key}`}
                          onClick={(e) => handleCanvasElementClick('contact.secretariat', e)}
                          className="rounded-2xl border border-white/10 p-5 bg-white/5 space-y-2 cursor-pointer hover:border-cyan-400/60 transition-all"
                        >
                          <span className="text-[10px] font-bold uppercase text-[#C01E30] block">Communication Desk</span>
                          <h4 className="text-sm font-bold">{ch.title}</h4>
                          <p className="text-xs font-mono text-cyan-400">{ch.email}</p>
                          <p className="text-[11px] opacity-75">{ch.description}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Hours, Instagram & Venue Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div
                      id="canvas-contact.hours"
                      onClick={(e) => handleCanvasElementClick('contact.hours', e)}
                      className="rounded-2xl border border-white/10 p-5 bg-white/5 space-y-2 cursor-pointer hover:border-cyan-400/60 transition-all"
                    >
                      <div className="flex items-center gap-2 text-[#C01E30]">
                        <Clock className="h-4 w-4" />
                        <h4 className="text-xs font-bold text-white">{content.contact?.hours?.title || 'Office Working Hours'}</h4>
                      </div>
                      <p className="text-xs font-semibold">{content.contact?.hours?.timing}</p>
                      <p className="text-[11px] opacity-70">{content.contact?.hours?.notes}</p>
                    </div>

                    <div
                      id="canvas-contact.instagram"
                      onClick={(e) => handleCanvasElementClick('contact.instagram', e)}
                      className="rounded-2xl border border-white/10 p-5 bg-white/5 space-y-2 cursor-pointer hover:border-cyan-400/60 transition-all"
                    >
                      <div className="flex items-center gap-2 text-[#C01E30]">
                        <Camera className="h-4 w-4" />
                        <h4 className="text-xs font-bold text-white">{content.contact?.instagram?.title || 'Official Instagram'}</h4>
                      </div>
                      <p className="text-xs font-bold text-cyan-400">{content.contact?.instagram?.handle}</p>
                      <p className="text-[11px] opacity-70">{content.contact?.instagram?.description}</p>
                    </div>

                    <div
                      id="canvas-contact.venue"
                      onClick={(e) => handleCanvasElementClick('contact.venue', e)}
                      className="rounded-2xl border border-white/10 p-5 bg-white/5 space-y-2 cursor-pointer hover:border-cyan-400/60 transition-all"
                    >
                      <div className="flex items-center gap-2 text-[#C01E30]">
                        <MapPin className="h-4 w-4" />
                        <h4 className="text-xs font-bold text-white">{content.contact?.venue?.title || 'Campus Venue'}</h4>
                      </div>
                      <p className="text-xs font-semibold">{content.contact?.venue?.institution}</p>
                      <p className="text-[11px] opacity-70">{content.contact?.venue?.address}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 4: NAVIGATION & MENU MANAGER
              ───────────────────────────────────────────────────────────── */}
              {activeStudioPage === 'navigation' && (
                <div id="canvas-navigation" className="space-y-6">
                  <div className="border-b border-white/10 pb-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#C01E30]">Global Navigation Manager</span>
                    <h2 className="text-2xl font-black">Website Header, Workspace Menus &amp; Desks</h2>
                    <p className="text-xs opacity-80 mt-1">
                      Configure or remove links from the website navbar.
                    </p>
                  </div>

                  {/* Events Desk Removal Banner */}
                  <div
                    id="canvas-navigation.eventsDesk"
                    onClick={(e) => handleCanvasElementClick('navigation.eventsDesk', e)}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer ${
                      selectedKey === 'navigation.eventsDesk' ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-white/10'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <Sliders className="h-4 w-4 text-[#C01E30]" />
                          <h3 className="text-lg font-bold">"Events Desk" Navigation Link</h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                              ? 'REMOVED / HIDDEN'
                              : 'ACTIVE ON NAVBAR'}
                          </span>
                        </div>
                        <p className="text-xs opacity-80 mt-1 max-w-xl">
                          Toggle whether the "Events Desk" section and nav button appear in the team workspace navbar on phone and desktop.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSectionVisibility('eventsDesk');
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md shrink-0 ${
                          content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        {content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                          ? 'Restore "Events Desk" to Nav'
                          : 'Remove "Events Desk" from Nav'}
                      </button>
                    </div>
                  </div>

                  {/* Navigation Preview Strip */}
                  <div className="rounded-2xl border border-white/10 p-6 bg-white/5 space-y-4">
                    <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Live Navbar Preview</h4>
                    <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-black/40 border border-white/10">
                      <span className="px-3 py-1.5 rounded-xl bg-[#C01E30] text-white text-xs font-bold">
                        Workspace
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-neutral-300">
                        Calendar
                      </span>
                      {!(content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false) && (
                        <span className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-1.5">
                          <span>Events Desk</span>
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        </span>
                      )}
                      <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-neutral-300">
                        EDC Anchors
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-neutral-300">
                        Dashboard
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  PAGE 5: EDC ANCHORS & TEAM (/team)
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
                  PAGE 6: EVENTS HUB (/events)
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
                  PAGE 7: GRAPHIC POSTER STUDIO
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
                  PAGE 8: WORKSPACE PREVIEW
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
            {/* 1. SECTION VISIBILITY BANNER (Allows hiding or removing ANY section) */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between ${
                isSectionHidden
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}
            >
              <div>
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider block opacity-70">
                  Website Visibility
                </span>
                <span className="font-bold text-xs">
                  {isSectionHidden ? '❌ Hidden from Live Site' : '✅ Active on Live Site'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleSectionVisibility(selectedKey)}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-all"
                >
                  {isSectionHidden ? 'Show' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => removeSection(selectedKey)}
                  className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20 transition-all"
                  title="Remove section from site"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 2. UNIVERSAL CONTENT & TEXT EDITING */}
            <div className="space-y-3 pb-4 border-b border-inherit">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-neutral-400">
                <span>Text Content &amp; Media</span>
                <Edit3 className="h-3.5 w-3.5 text-cyan-400" />
              </div>

              {/* 0. ANNOUNCEMENT MARQUEE */}
              {selectedKey === 'announcement' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-white">Marquee Enabled on Live Site</label>
                    <input
                      type="checkbox"
                      checked={content.announcement?.enabled !== false}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          announcement: { ...(prev.announcement || {}), enabled: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#C01E30] rounded"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Eyebrow Tag / Badge</label>
                    <input
                      type="text"
                      value={content.announcement?.badge || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          announcement: { ...(prev.announcement || {}), badge: e.target.value },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Marquee Headline Text</label>
                    <textarea
                      rows={2}
                      value={content.announcement?.text || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          announcement: { ...(prev.announcement || {}), text: e.target.value },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Destination URL / Anchor</label>
                    <input
                      type="text"
                      value={content.announcement?.link || ''}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          announcement: { ...(prev.announcement || {}), link: e.target.value },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </div>
              )}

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
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                        }`}
                    />
                  </div>
                </>
              )}

              {/* B. HERO PRIMARY & SECONDARY BUTTONS */}
              {selectedKey.startsWith('hero.') && (
                <div className="space-y-3">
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* C. ANCHORS & LEADERSHIP (TEAM) */}
              {(selectedKey === 'team' || selectedKey.startsWith('team.')) && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Eyebrow</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.team?.eyebrow || 'Leadership & Operational Cells'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            team: { ...(prev.sectionHeaders?.team || {}), eyebrow: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Heading / Title</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.team?.title || 'EDC Anchors & Mentors'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            team: { ...(prev.sectionHeaders?.team || {}), title: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Subtitle / Description</label>
                    <textarea
                      rows={2}
                      value={content.sectionHeaders?.team?.subtitle || 'Faculty patrons, advisory heads, and student leads architecting Central India\'s premier collegiate entrepreneurship cell.'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            team: { ...(prev.sectionHeaders?.team || {}), subtitle: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    <label className="text-[10px] font-bold text-cyan-400 block mb-1">Select Member to Edit</label>
                    <select
                      value={selectedKey.includes('.') ? parseInt(selectedKey.split('.')[1]) : 0}
                      onChange={(e) => setSelectedKey(`team.${e.target.value}`)}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-semibold ${
                        isDarkStudio ? 'border-white/10 bg-black/40 text-white' : 'border-neutral-300 bg-neutral-100 text-black'
                      }`}
                    >
                      {(content.team || []).map((m: any, i: number) => (
                        <option key={i} value={i}>
                          #{i + 1} — {m.name || 'Anchor'} ({m.designation || m.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const isSpecificIndex = selectedKey.includes('.');
                    const idx = isSpecificIndex ? parseInt(selectedKey.split('.')[1]) : 0;
                    const member = (content.team || [])[idx] || (content.team || [])[0] || {};

                    return (
                      <div className="space-y-3 pt-1">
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                              className={`flex-1 rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                            className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
                </div>
              )}

              {/* D. E-SUMMIT FLAGSHIP */}
              {selectedKey === 'summit' && (
                <>
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Eyebrow Badge</label>
                    <input
                      type="text"
                      value={content.summit?.badge || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, badge: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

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
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                        }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Dates Notice (e.g. Announcing Soon)</label>
                    <input
                      type="text"
                      value={content.summit?.datesText || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, datesText: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                        }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Venue Location</label>
                    <input
                      type="text"
                      value={content.summit?.venue || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, venue: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                        }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Summary Paragraph</label>
                    <textarea
                      rows={3}
                      value={content.summit?.summary || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, summit: { ...prev.summit, summary: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                        }`}
                    />
                  </div>
                </>
              )}

              {/* E. KEYNOTE SPEAKERS */}
              {selectedKey === 'speakers' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Eyebrow</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.speakers?.eyebrow || 'Distinguished Guests'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            speakers: { ...(prev.sectionHeaders?.speakers || {}), eyebrow: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Heading / Title</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.speakers?.title || 'Keynote Speakers'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            speakers: { ...(prev.sectionHeaders?.speakers || {}), title: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Badge / Subtitle</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.speakers?.badge || '16 Keynote Leaders & Cultural Icons'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            speakers: { ...(prev.sectionHeaders?.speakers || {}), badge: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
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
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Eyebrow</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.investors?.eyebrow || 'Venture Ecosystem'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            investors: { ...(prev.sectionHeaders?.investors || {}), eyebrow: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Heading / Title</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            investors: { ...(prev.sectionHeaders?.investors || {}), title: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Badge / Subtitle</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.investors?.badge || '6 Venture Partners & PitchBiz Jury'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            investors: { ...(prev.sectionHeaders?.investors || {}), badge: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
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

              {/* F2. INITIATIVES & HACKATHONS */}
              {selectedKey === 'initiatives' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Eyebrow</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.initiatives?.eyebrow || 'Action Platforms'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            initiatives: { ...(prev.sectionHeaders?.initiatives || {}), eyebrow: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Heading / Title</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.initiatives?.title || 'Initiatives & Hackathons'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            initiatives: { ...(prev.sectionHeaders?.initiatives || {}), title: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Calendar Link Button Text</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.initiatives?.calendarLinkText || 'View Full Event Calendar'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            initiatives: { ...(prev.sectionHeaders?.initiatives || {}), calendarLinkText: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-[10px] font-bold text-cyan-400">Total Initiatives: {(content.initiatives || []).length}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newInit = {
                          code: 'NEW',
                          title: 'New Flagship Initiative',
                          summary: 'Comprehensive description of the innovation initiative or hackathon.',
                          cadence: 'Annual Edition',
                          link: '/events',
                          btnLabel: 'Inspect Program',
                          image: '/Images/events/edc-event-22.webp',
                        };
                        updateContent((prev) => ({
                          ...prev,
                          initiatives: [...(prev.initiatives || []), newInit],
                        }));
                        showToast('Added initiative.');
                      }}
                      className="px-2 py-1 rounded bg-[#C01E30] text-white text-[10px] font-bold"
                    >
                      + Add Initiative
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
                    {(content.initiatives || []).map((init: any, i: number) => (
                      <div key={i} className="p-2.5 rounded-xl border border-white/10 bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <input
                            type="text"
                            value={init.code || ''}
                            onChange={(e) => {
                              const updated = [...(content.initiatives || [])];
                              updated[i] = { ...updated[i], code: e.target.value };
                              updateContent((prev) => ({ ...prev, initiatives: updated }));
                            }}
                            className="font-mono text-[10px] font-bold text-[#C01E30] bg-black/30 px-1.5 py-0.5 rounded border border-white/10 w-24 uppercase"
                            placeholder="CODE"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (content.initiatives || []).filter((_: any, idx: number) => idx !== i);
                              updateContent((prev) => ({ ...prev, initiatives: updated }));
                            }}
                            className="text-neutral-400 hover:text-rose-500"
                            title="Delete initiative"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Title</label>
                          <input
                            type="text"
                            value={init.title || ''}
                            onChange={(e) => {
                              const updated = [...(content.initiatives || [])];
                              updated[i] = { ...updated[i], title: e.target.value };
                              updateContent((prev) => ({ ...prev, initiatives: updated }));
                            }}
                            className={`w-full rounded-lg px-2 py-1 border text-xs font-bold ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Summary / Description</label>
                          <textarea
                            rows={2}
                            value={init.summary || init.desc || init.description || ''}
                            onChange={(e) => {
                              const updated = [...(content.initiatives || [])];
                              updated[i] = { ...updated[i], summary: e.target.value, desc: e.target.value };
                              updateContent((prev) => ({ ...prev, initiatives: updated }));
                            }}
                            className={`w-full rounded-lg px-2 py-1 border text-[11px] leading-relaxed ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Cadence / Schedule</label>
                            <input
                              type="text"
                              value={init.cadence || ''}
                              onChange={(e) => {
                                const updated = [...(content.initiatives || [])];
                                updated[i] = { ...updated[i], cadence: e.target.value };
                                updateContent((prev) => ({ ...prev, initiatives: updated }));
                              }}
                              placeholder="e.g. Annual Edition"
                              className={`w-full rounded-lg px-2 py-1 border text-[10px] ${
                                isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Button Label</label>
                            <input
                              type="text"
                              value={init.btnLabel || 'Inspect Program'}
                              onChange={(e) => {
                                const updated = [...(content.initiatives || [])];
                                updated[i] = { ...updated[i], btnLabel: e.target.value };
                                updateContent((prev) => ({ ...prev, initiatives: updated }));
                              }}
                              className={`w-full rounded-lg px-2 py-1 border text-[10px] ${
                                isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Button Destination Link</label>
                          <input
                            type="text"
                            value={init.link || ''}
                            onChange={(e) => {
                              const updated = [...(content.initiatives || [])];
                              updated[i] = { ...updated[i], link: e.target.value };
                              updateContent((prev) => ({ ...prev, initiatives: updated }));
                            }}
                            className={`w-full rounded-lg px-2 py-1 border text-[10px] font-mono ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Image URL</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={init.image || ''}
                              onChange={(e) => {
                                const updated = [...(content.initiatives || [])];
                                updated[i] = { ...updated[i], image: e.target.value };
                                updateContent((prev) => ({ ...prev, initiatives: updated }));
                              }}
                              className={`flex-1 rounded-lg px-2 py-1 border text-[10px] font-mono ${
                                isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                              }`}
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
                                      const updated = [...(content.initiatives || [])];
                                      updated[i] = { ...updated[i], image: url };
                                      updateContent((prev) => ({ ...prev, initiatives: updated }));
                                    });
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* F3. AUDITED IMPACT METRICS */}
              {selectedKey === 'metrics' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Eyebrow</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.metrics?.eyebrow || 'Impact Metrics'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            metrics: { ...(prev.sectionHeaders?.metrics || {}), eyebrow: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Heading / Title</label>
                    <input
                      type="text"
                      value={content.sectionHeaders?.metrics?.title || 'Our Audited Numbers'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            metrics: { ...(prev.sectionHeaders?.metrics || {}), title: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Section Subtitle / Description</label>
                    <textarea
                      rows={2}
                      value={content.sectionHeaders?.metrics?.subtitle || 'Audited ecosystem outcomes across Acropolis Indore, AIIH Foundation cohorts, and state-backed innovation pipelines.'}
                      onChange={(e) =>
                        updateContent((prev) => ({
                          ...prev,
                          sectionHeaders: {
                            ...(prev.sectionHeaders || {}),
                            metrics: { ...(prev.sectionHeaders?.metrics || {}), subtitle: e.target.value },
                          },
                        }))
                      }
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-[10px] font-bold text-cyan-400">Total Metrics: {(content.metrics || []).length}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newMetric = {
                          value: '100+',
                          label: 'New Outcome Metric',
                          detail: 'Description of audited milestone result achieved across campuses.',
                        };
                        updateContent((prev) => ({
                          ...prev,
                          metrics: [...(prev.metrics || []), newMetric],
                        }));
                        showToast('Added metric stat.');
                      }}
                      className="px-2 py-1 rounded bg-[#C01E30] text-white text-[10px] font-bold"
                    >
                      + Add Metric
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                    {(content.metrics || []).map((m: any, i: number) => (
                      <div key={i} className="p-2.5 rounded-xl border border-white/10 bg-white/5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <input
                            type="text"
                            value={m.value || ''}
                            onChange={(e) => {
                              const updated = [...(content.metrics || [])];
                              updated[i] = { ...updated[i], value: e.target.value };
                              updateContent((prev) => ({ ...prev, metrics: updated }));
                            }}
                            className="font-black text-sm text-[#C01E30] bg-transparent border-0 outline-none w-28"
                            placeholder="Value (e.g. 2 Lakh+)"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (content.metrics || []).filter((_: any, idx: number) => idx !== i);
                              updateContent((prev) => ({ ...prev, metrics: updated }));
                            }}
                            className="text-neutral-400 hover:text-rose-500"
                            title="Delete metric"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Metric Label</label>
                          <input
                            type="text"
                            value={m.label || ''}
                            onChange={(e) => {
                              const updated = [...(content.metrics || [])];
                              updated[i] = { ...updated[i], label: e.target.value };
                              updateContent((prev) => ({ ...prev, metrics: updated }));
                            }}
                            className={`w-full rounded-lg px-2 py-1 border text-xs font-bold ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-semibold text-neutral-400 block mb-0.5">Detail / Subtext</label>
                          <textarea
                            rows={2}
                            value={m.detail || ''}
                            onChange={(e) => {
                              const updated = [...(content.metrics || [])];
                              updated[i] = { ...updated[i], detail: e.target.value };
                              updateContent((prev) => ({ ...prev, metrics: updated }));
                            }}
                            className={`w-full rounded-lg px-2 py-1 border text-[11px] leading-relaxed ${
                              isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                            }`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* G. ABOUT PAGE INSPECTOR */}
              {selectedKey.startsWith('about') && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Header Eyebrow</label>
                    <input
                      type="text"
                      value={content.about?.heroEyebrow || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, about: { ...prev.about, heroEyebrow: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Header Title</label>
                    <input
                      type="text"
                      value={content.about?.heroTitle || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, about: { ...prev.about, heroTitle: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Header Subtitle</label>
                    <textarea
                      rows={2}
                      value={content.about?.heroSubtitle || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, about: { ...prev.about, heroSubtitle: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Our Mission</label>
                    <textarea
                      rows={3}
                      value={content.about?.mission || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, about: { ...prev.about, mission: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Our Vision</label>
                    <textarea
                      rows={3}
                      value={content.about?.vision || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, about: { ...prev.about, vision: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs leading-relaxed ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* H. CONTACT PAGE INSPECTOR */}
              {selectedKey.startsWith('contact') && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Contact Page Title</label>
                    <input
                      type="text"
                      value={content.contact?.title || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, contact: { ...prev.contact, title: e.target.value } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Inquiries Mailbox</label>
                    <input
                      type="text"
                      value={content.contact?.channels?.[0]?.email || 'edc@acropolis.in'}
                      onChange={(e) => {
                        const channels = [...(content.contact?.channels || [])];
                        channels[0] = { ...(channels[0] || {}), email: e.target.value, title: 'General Secretariat & Inquiries' };
                        updateContent((prev) => ({ ...prev, contact: { ...prev.contact, channels } }));
                      }}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Partnerships Email</label>
                    <input
                      type="text"
                      value={content.contact?.channels?.[1]?.email || 'partnerships@acropolis.in'}
                      onChange={(e) => {
                        const channels = [...(content.contact?.channels || [])];
                        channels[1] = { ...(channels[1] || {}), email: e.target.value, title: 'Partnerships & Conclave Sponsorships' };
                        updateContent((prev) => ({ ...prev, contact: { ...prev.contact, channels } }));
                      }}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Office Working Hours</label>
                    <input
                      type="text"
                      value={content.contact?.hours?.timing || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, contact: { ...prev.contact, hours: { ...(prev.contact?.hours || {}), timing: e.target.value } } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Instagram Handle</label>
                    <input
                      type="text"
                      value={content.contact?.instagram?.handle || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, contact: { ...prev.contact, instagram: { ...(prev.contact?.instagram || {}), handle: e.target.value } } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Campus Address</label>
                    <textarea
                      rows={2}
                      value={content.contact?.venue?.address || ''}
                      onChange={(e) => updateContent((prev) => ({ ...prev, contact: { ...prev.contact, venue: { ...(prev.contact?.venue || {}), address: e.target.value } } }))}
                      className={`w-full rounded-lg px-2.5 py-1.5 border text-xs ${
                        isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* I. NAVIGATION MANAGER INSPECTOR */}
              {selectedKey.startsWith('navigation') && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
                    <span className="text-[10px] font-bold uppercase text-cyan-400 block">Events Desk Toggle</span>
                    <p className="text-[11px] text-neutral-300">
                      Remove the "Events Desk" button completely from the header on phone and desktop.
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleSectionVisibility('eventsDesk')}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-md ${
                        content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                      }`}
                    >
                      {content.navigation?.hideEventsDesk || content.sectionVisibility?.eventsDesk === false
                        ? 'Restore "Events Desk" to Nav'
                        : 'Remove "Events Desk" from Nav'}
                    </button>
                  </div>
                </div>
              )}

              {/* J. GRAPHIC POSTER STUDIO */}
              {selectedKey.startsWith('posters.') && (
                <div className="space-y-3">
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
                </div>
              )}

              {/* K. FOOTER */}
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

            {/* 3. GEOMETRY & SIZING (Figma Box Properties) */}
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
                    className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
                      }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-neutral-400 block mb-1">Padding Y (px)</label>
                  <input
                    type="number"
                    value={currentStyles.paddingY ?? 32}
                    onChange={(e) => updateElementStyle(selectedKey, { paddingY: parseInt(e.target.value) || 0 })}
                    className={`w-full rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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

            {/* 4. COLOR & THEME FILLS */}
            <div className="space-y-3 pb-4 border-b border-inherit">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-neutral-400">
                <span>Color &amp; Theme Fills</span>
                <Palette className="h-3.5 w-3.5" />
              </div>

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
                    className={`flex-1 rounded-lg px-2.5 py-1.5 border text-xs font-mono ${isDarkStudio ? 'border-white/10 bg-black/30 text-white' : 'border-neutral-300 bg-neutral-50 text-black'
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
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Key className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-bold text-white">Developer Handover Credentials</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHandoverModal(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-400 my-3 leading-relaxed">
              When passing on management of the website to the next team or developer lead, share the credentials below or set a new password.
            </p>

            {handoverStatus && (
              <div className="p-3 mb-3 rounded-xl border border-white/10 bg-black/30 text-xs">
                {handoverStatus}
              </div>
            )}

            <form onSubmit={handleHandoverPassword} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Developer Login ID</label>
                <input
                  type="text"
                  readOnly
                  value="edc-developer"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-mono text-cyan-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentDevPassword}
                  onChange={(e) => setCurrentDevPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-300 block mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newDevPassword}
                  onChange={(e) => setNewDevPassword(e.target.value)}
                  placeholder="New password (min 6 characters)"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-300 block mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmDevPassword}
                  onChange={(e) => setConfirmDevPassword(e.target.value)}
                  placeholder="Re-type new password"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHandoverModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black shadow-md"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
