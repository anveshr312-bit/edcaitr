'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Globe,
  Search,
  User,
} from 'lucide-react';
import type { AcademicYearOption } from '../../lib/analytics/serverAnalytics';
import { ThemeToggleButton } from '../ui/ThemeToggle';

export const WORKSPACE_NAV_LINKS = [
  { label: 'Hub', href: '/workspace', exact: true },
  { label: 'Analytics', href: '/workspace/analytics' },
  { label: 'Events', href: '/workspace/events' },
  { label: 'My Journey', href: '/workspace/journey' },
  { label: 'Contributions', href: '/workspace/contributions' },
  { label: 'Calendar', href: '/workspace/calendar' },
  { label: 'Profile', href: '/account/profile' },
] as const;

export function WorkspaceTopBar({
  userId,
  avatarUrl,
  fullName,
  academicYear,
  onAcademicYearChange,
  academicYears,
  currentAcademicYearCode,
  academicYearLoading = false,
}: {
  userId?: string;
  avatarUrl?: string | null;
  fullName?: string;
  academicYear?: string;
  onAcademicYearChange?: (next: string) => void;
  academicYears?: AcademicYearOption[];
  currentAcademicYearCode?: string;
  academicYearLoading?: boolean;
}) {
  const pathname = usePathname() || '/workspace';

  const openCommandSearch = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Compact Brand Pill */}
        <Link
          href="/workspace"
          className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-4 py-1.5 text-sm font-medium tracking-[-0.02em] text-[#202020] dark:text-[#F4F3EF] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:border-black/20 dark:hover:border-white/20 transition-all no-underline shrink-0"
        >
          <span className="h-2 w-2 rounded-full bg-[#C51E2E]" />
          <span>EDC Workspace</span>
        </Link>

        {/* Center: Unified Single Pill Navigation (Desktop) */}
        <nav
          aria-label="Workspace navigation"
          className="hidden lg:flex items-center rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8]/95 dark:bg-[#242321]/95 p-1 shadow-[0_4px_18px_-6px_rgba(32,32,32,0.08)]"
        >
          {WORKSPACE_NAV_LINKS.map((item) => {
            const isActive =
              'exact' in item && item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap no-underline transition-all duration-150 ${
                  isActive
                    ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020] shadow-xs'
                    : 'text-[#66645F] dark:text-[#A4A099] hover:text-[#202020] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Floating Controls Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          {academicYears && onAcademicYearChange && academicYear !== undefined && (
            <AcademicYearSelector
              value={academicYear}
              onChange={onAcademicYearChange}
              years={academicYears}
              currentCode={currentAcademicYearCode ?? ''}
              loading={academicYearLoading}
            />
          )}

          <button
            type="button"
            onClick={openCommandSearch}
            title="Command Search (Ctrl+K)"
            aria-label="Open command search"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-0 text-[#55534E] dark:text-[#B5B0A8] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:text-[#202020] dark:hover:text-[#F4F3EF] hover:border-black/20 transition-all cursor-pointer"
          >
            <Search className="h-4 w-4" strokeWidth={1.6} />
          </button>

          <WorkspaceNotificationPopover />

          <Link
            href="/"
            title="Public Website"
            aria-label="Go to Public Website"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] text-[#55534E] dark:text-[#B5B0A8] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:text-[#202020] dark:hover:text-[#F4F3EF] hover:border-black/20 transition-all no-underline"
          >
            <Globe className="h-4 w-4" strokeWidth={1.6} />
          </Link>

          <ThemeToggleButton
            variant="circle"
            start="top-right"
            blur={false}
            className="!size-9 !border-black/[0.08] dark:!border-white/[0.1] !bg-[#FCFBF8] dark:!bg-[#242321] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)]"
          />

          <Link
            href={userId ? `/members/${userId}` : '/account/profile'}
            title={fullName ? `${fullName} · Dossier` : 'My Dossier'}
            aria-label="Open Personal Member Dossier"
            className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] text-[#202020] dark:text-[#F4F3EF] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:border-[#C51E2E]/50 transition-all no-underline"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={fullName || 'Member'} className="h-full w-full object-cover object-top" />
            ) : (
              <User className="h-4 w-4" strokeWidth={1.6} />
            )}
          </Link>
        </div>
      </div>

      {/* Tablet / Mobile Horizontal Pill Nav */}
      <nav
        aria-label="Workspace navigation mobile"
        className="flex lg:hidden items-center gap-1 overflow-x-auto rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8]/95 dark:bg-[#242321]/95 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {WORKSPACE_NAV_LINKS.map((item) => {
          const isActive =
            'exact' in item && item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap no-underline shrink-0 transition-all duration-150 ${
                isActive
                  ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                  : 'text-[#66645F] dark:text-[#A4A099]'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/**
 * Floating ambient shell wrapping all unified Workspace pages.
 */
export function WorkspaceAmbientShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F4F3EF] dark:bg-[#161514] text-[#202020] dark:text-[#F4F3EF] relative overflow-x-clip">
      {/* Localized warm cream ambient glow matching the reference frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(245,214,148,0.34),transparent_48%),radial-gradient(ellipse_at_bottom_right,rgba(245,214,148,0.22),transparent_42%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(197,30,46,0.08),transparent_48%)]"
      />
      <div className="relative z-10 mx-auto w-full max-w-[1380px] px-3.5 py-4 pb-24 sm:px-6 sm:py-5 md:pb-8 space-y-5">
        {children}
      </div>
    </div>
  );
}

interface AcademicYearSelectorProps {
  value: string;
  onChange: (nextValue: string) => void;
  years: AcademicYearOption[];
  currentCode: string;
  loading?: boolean;
}

export function AcademicYearSelector({
  value,
  onChange,
  years,
  currentCode,
  loading = false,
}: AcademicYearSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentYearObj = years.find((y) => y.code === currentCode) ?? years[0];
  const previousYears = years.filter((y) => y.code !== currentYearObj?.code);

  const selectedLabel =
    value === 'lifetime'
      ? 'Lifetime'
      : value === 'current' || value === currentYearObj?.code
        ? currentYearObj?.label ?? 'Current AY'
        : years.find((y) => y.code === value)?.label ?? value;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex h-9 items-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] px-3.5 py-0 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:border-black/20 dark:hover:border-white/20 transition-all duration-150 cursor-pointer"
      >
        <Calendar className="h-3.5 w-3.5 text-[#C51E2E]" strokeWidth={1.6} />
        <span>{selectedLabel}</span>
        {loading ? (
          <span className="h-3 w-3 rounded-full border-2 border-[#C51E2E]/30 border-t-[#C51E2E] animate-spin" />
        ) : (
          <ChevronDown className={`h-3.5 w-3.5 opacity-60 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} strokeWidth={1.6} />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-2 w-60 rounded-2xl border border-black/[0.07] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-1.5 shadow-[0_20px_50px_-14px_rgba(24,20,16,0.22)] z-50 transition-all duration-150"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[#777570] dark:text-[#9E9A93]">
            Reporting Window
          </div>

          <button
            type="button"
            onClick={() => {
              onChange('lifetime');
              setOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-xl border-0 bg-transparent px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
              value === 'lifetime'
                ? 'bg-[#EAE7E0] dark:bg-white/[0.08] text-[#C51E2E]'
                : 'text-[#202020] dark:text-[#F4F3EF] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
            }`}
          >
            <span>Lifetime (All Records)</span>
            {value === 'lifetime' && <Check className="h-3.5 w-3.5" />}
          </button>

          {currentYearObj && (
            <button
              type="button"
              onClick={() => {
                onChange(currentYearObj.code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl border-0 bg-transparent px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                value === currentYearObj.code || value === 'current'
                  ? 'bg-[#EAE7E0] dark:bg-white/[0.08] text-[#C51E2E]'
                  : 'text-[#202020] dark:text-[#F4F3EF] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <div>
                <div>Current Academic Year</div>
                <div className="text-[10px] text-[#777570] dark:text-[#9E9A93]">
                  {currentYearObj.label}
                </div>
              </div>
              {(value === currentYearObj.code || value === 'current') && <Check className="h-3.5 w-3.5" />}
            </button>
          )}

          {previousYears.length > 0 && (
            <>
              <div className="mt-1 border-t border-black/[0.06] dark:border-white/[0.08] px-2.5 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#777570] dark:text-[#9E9A93]">
                Previous Academic Years
              </div>
              {previousYears.map((ay) => (
                <button
                  key={ay.code}
                  type="button"
                  onClick={() => {
                    onChange(ay.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border-0 bg-transparent px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    value === ay.code
                      ? 'bg-[#EAE7E0] dark:bg-white/[0.08] text-[#C51E2E]'
                      : 'text-[#202020] dark:text-[#F4F3EF] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{ay.label}</span>
                  {value === ay.code && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export interface WorkspacePopoverNotification {
  id: string;
  title: string;
  description: string;
  category: string;
  href: string;
  timestamp: string;
  unread: boolean;
}

export function WorkspaceNotificationPopover() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<WorkspacePopoverNotification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.notifications) ? data.notifications : [];
        setItems(list);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const unreadCount = items.filter((n) => n.unread).length;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Workspace notifications"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-0 text-[#55534E] dark:text-[#B5B0A8] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:text-[#202020] dark:hover:text-[#F4F3EF] hover:border-black/20 transition-all duration-150 cursor-pointer"
      >
        <Bell className="h-4 w-4" strokeWidth={1.6} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C51E2E] px-1 text-[10px] font-medium text-white tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-black/[0.07] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#242321] p-3.5 shadow-[0_22px_54px_-16px_rgba(24,20,16,0.28)] z-50 transition-all duration-150">
          <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-2.5 mb-2">
            <div>
              <h3 className="m-0 text-sm font-medium text-[#202020] dark:text-[#F4F3EF]">
                Notifications
              </h3>
              <p className="m-0 text-[11px] text-[#777570] dark:text-[#9E9A93]">
                Tasks, mentions &amp; event alerts
              </p>
            </div>
            <span className="rounded-full bg-[#EAE7E0] dark:bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#C51E2E] tabular-nums">
              {unreadCount} unread
            </span>
          </div>

          {!loaded ? (
            <div className="py-6 text-center text-xs text-[#777570]">Loading notifications…</div>
          ) : items.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#777570] dark:text-[#9E9A93]">
              All caught up — no pending alerts.
            </div>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto pr-0.5">
              {items.slice(0, 8).map((item) => (
                <Link
                  key={item.id}
                  href={item.href || '/workspace'}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl p-2.5 no-underline transition-colors hover:bg-[#EAE7E0]/60 dark:hover:bg-white/[0.06]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                      {item.title}
                    </span>
                    {item.unread && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C51E2E] shrink-0" />
                    )}
                  </div>
                  <p className="mt-0.5 mb-0 text-[11px] leading-snug text-[#777570] dark:text-[#9E9A93] line-clamp-2">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
