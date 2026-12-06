'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Compass,
  FolderKanban,
  LayoutDashboard,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import type { AcademicYearOption } from '../../lib/analytics/serverAnalytics';

export const WORKSPACE_NAV_LINKS = [
  { label: 'Hub', href: '/workspace', icon: LayoutDashboard, exact: true },
  { label: 'Organization Analytics', shortLabel: 'Analytics', href: '/workspace/analytics', icon: BarChart3 },
  { label: 'Events', href: '/workspace/events', icon: FolderKanban },
  { label: 'My Journey', href: '/workspace/journey', icon: Compass },
  { label: 'Contributions', href: '/workspace/contributions', icon: Sparkles },
  { label: 'Calendar', href: '/workspace/calendar', icon: Calendar },
  { label: 'Profile', href: '/account/profile', icon: UserCircle2 },
] as const;

export function WorkspacePillNav() {
  const pathname = usePathname() || '/workspace';

  return (
    <nav
      aria-label="Workspace navigation"
      className="rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-[#F5F0E8]/90 dark:bg-[#1C1A18]/90 p-1.5 shadow-[0_6px_24px_-10px_rgba(24,20,16,0.12)] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex items-center gap-1 min-w-max">
        {WORKSPACE_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive =
            'exact' in item && item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-[#1C1917] text-[#FAF7F2] dark:bg-[#FAF7F2] dark:text-[#1C1917] shadow-xs'
                  : 'text-[#5C544B] dark:text-[#B5ACA3] hover:text-[#1C1917] dark:hover:text-[#FAF7F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#E34D5D] dark:text-[#C51E2E]' : 'opacity-75'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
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
        ? `Current (${currentYearObj?.label ?? 'AY'})`
        : years.find((y) => y.code === value)?.label ?? value;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/95 dark:bg-[#221F1C] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] shadow-xs hover:border-[#C51E2E]/45 transition-all cursor-pointer"
      >
        <Calendar className="h-3.5 w-3.5 text-[#C51E2E]" />
        <span>{selectedLabel}</span>
        {loading ? (
          <span className="h-3 w-3 rounded-full border-2 border-[#C51E2E]/30 border-t-[#C51E2E] animate-spin" />
        ) : (
          <ChevronDown className={`h-3.5 w-3.5 opacity-60 transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-2 w-60 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FFFDF9] dark:bg-[#221F1C] p-1.5 shadow-[0_18px_48px_-14px_rgba(24,20,16,0.22)] z-50"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#787067] dark:text-[#9D948B]">
            Reporting Window
          </div>

          <button
            type="button"
            onClick={() => {
              onChange('lifetime');
              setOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
              value === 'lifetime'
                ? 'bg-[#F5EFE6] dark:bg-white/[0.08] text-[#C51E2E]'
                : 'text-[#1C1917] dark:text-[#FAF7F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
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
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                value === currentYearObj.code || value === 'current'
                  ? 'bg-[#F5EFE6] dark:bg-white/[0.08] text-[#C51E2E]'
                  : 'text-[#1C1917] dark:text-[#FAF7F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <div>
                <div>Current Academic Year</div>
                <div className="text-[10px] font-medium text-[#787067] dark:text-[#9D948B]">
                  {currentYearObj.label}
                </div>
              </div>
              {(value === currentYearObj.code || value === 'current') && <Check className="h-3.5 w-3.5" />}
            </button>
          )}

          {previousYears.length > 0 && (
            <>
              <div className="mt-1 border-t border-black/[0.06] dark:border-white/[0.08] px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#787067] dark:text-[#9D948B]">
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
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    value === ay.code
                      ? 'bg-[#F5EFE6] dark:bg-white/[0.08] text-[#C51E2E] font-semibold'
                      : 'text-[#1C1917] dark:text-[#FAF7F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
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
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white/95 dark:bg-[#221F1C] text-[#1C1917] dark:text-[#FAF7F2] shadow-xs hover:border-[#C51E2E]/45 transition-all cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C51E2E] px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FFFDF9] dark:bg-[#221F1C] p-3 shadow-[0_22px_54px_-16px_rgba(24,20,16,0.28)] z-50">
          <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-2.5 mb-2">
            <div>
              <h3 className="m-0 font-display text-sm font-semibold text-[#1C1917] dark:text-[#FAF7F2]">
                Workspace Alerts
              </h3>
              <p className="m-0 text-[11px] text-[#787067] dark:text-[#9D948B]">
                Assigned tasks, mentions &amp; event updates
              </p>
            </div>
            <span className="rounded-full bg-[#F5EFE6] dark:bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-[#C51E2E]">
              {unreadCount} unread
            </span>
          </div>

          {!loaded ? (
            <div className="py-6 text-center text-xs text-[#787067]">Loading notifications…</div>
          ) : items.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#787067] dark:text-[#9D948B]">
              No pending workspace notifications right now.
            </div>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
              {items.slice(0, 8).map((item) => (
                <Link
                  key={item.id}
                  href={item.href || '/workspace'}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl p-2.5 transition-colors hover:bg-[#F5EFE6] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                      {item.title}
                    </span>
                    {item.unread && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C51E2E] shrink-0" />
                    )}
                  </div>
                  <p className="mt-0.5 mb-0 text-[11px] leading-snug text-[#5C544B] dark:text-[#B5ACA3] line-clamp-2">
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
