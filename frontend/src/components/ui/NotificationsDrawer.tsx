'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchNotificationsCached,
  getCachedNotificationsSync,
} from '../../lib/clientCache';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Cake,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Search,
  Settings,
  X,
} from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  category: 'system' | 'recruitment' | 'task' | 'message' | 'event' | 'birthday';
  href: string;
  timestamp: string;
  unread: boolean;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  eventId?: string | null;
}

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

const READ_STORAGE_KEY = 'edc_read_notifs_v1';
const SEEN_OS_STORAGE_KEY = 'edc_os_notified_v1';
const DISMISS_BANNER_KEY = 'edc_notif_banner_dismissed';

function formatDayTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  const day = date.toLocaleDateString('en-IN', { weekday: 'long' });
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return `${day} ${time}`;
}

function formatRelativeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function NotificationsDrawer({
  variant = 'default',
}: {
  variant?: 'default' | 'workspace';
} = {}) {
  const cachedInitial = getCachedNotificationsSync();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [tab, setTab] = useState<'all' | 'alerts' | 'notices'>('all');
  const [search, setSearch] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    () => cachedInitial?.notifications ?? []
  );
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(
    () => cachedInitial?.announcements ?? []
  );
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [perm, setPerm] = useState<PermissionState>('default');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showAskToast, setShowAskToast] = useState(false);

  // Sync browser notification permission & register /sw.js
  useEffect(() => {
    setMounted(true);
    let dismissed = false;
    try {
      const savedRead = localStorage.getItem(READ_STORAGE_KEY);
      if (savedRead) setReadIds(new Set(JSON.parse(savedRead)));
      dismissed = localStorage.getItem(DISMISS_BANNER_KEY) === '1';
      setBannerDismissed(dismissed);
    } catch {}

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPerm('unsupported');
      return;
    }

    const currentPerm = Notification.permission as PermissionState;
    setPerm(currentPerm);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    if (currentPerm === 'default' && !dismissed) {
      const timer = window.setTimeout(() => setShowAskToast(true), 2400);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const showSystemAlert = useCallback(async (title: string, body: string, url: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/icon.png',
            badge: '/icon.png',
            data: { url },
          });
          return;
        }
      }
      new Notification(title, { body, icon: '/icon.png' });
    } catch {}
  }, []);

  // Sync /api/notifications via client cache cleanly without spamming requests per navigation
  useEffect(() => {
    let active = true;

    const fetchNotifs = async (force = false) => {
      try {
        const data = await fetchNotificationsCached(force);
        if (!data || !active) return;

        const nextNotifs: NotificationItem[] = data.notifications || [];
        const nextAnnouncements: AnnouncementItem[] = data.announcements || [];
        setNotifications(nextNotifs);
        setAnnouncements(nextAnnouncements);

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            const seenRaw = localStorage.getItem(SEEN_OS_STORAGE_KEY);
            const seenSet = new Set<string>(seenRaw ? JSON.parse(seenRaw) : []);
            const isFirstSeed = !seenRaw;

            const freshItems: Array<{ id: string; title: string; body: string; url: string }> = [];
            for (const n of nextNotifs) {
              if (!seenSet.has(n.id)) {
                seenSet.add(n.id);
                if (!isFirstSeed && n.unread) {
                  freshItems.push({ id: n.id, title: n.title, body: n.description, url: n.href });
                }
              }
            }
            for (const a of nextAnnouncements.slice(0, 5)) {
              const key = `ann-${a.id}`;
              if (!seenSet.has(key)) {
                seenSet.add(key);
                if (!isFirstSeed) {
                  freshItems.push({
                    id: key,
                    title: `EDC Announcement: ${a.title}`,
                    body: a.body.slice(0, 120),
                    url: '/portal/announcements',
                  });
                }
              }
            }

            localStorage.setItem(SEEN_OS_STORAGE_KEY, JSON.stringify(Array.from(seenSet).slice(-100)));

            for (const item of freshItems.slice(0, 2)) {
              await showSystemAlert(item.title, item.body, item.url);
            }
          } catch {}
        }
      } catch {}
    };

    void fetchNotifs(false);
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void fetchNotifs(true);
      }
    }, 90_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [showSystemAlert]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const requestPhonePermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPerm('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPerm(result as PermissionState);
      setShowAskToast(false);
      if (result === 'granted') {
        await showSystemAlert(
          'EDC Acropolis Notifications Enabled',
          'You will receive live announcements and pass updates directly on your device.',
          '/portal/announcements'
        );
      } else {
        setBannerDismissed(true);
        try {
          localStorage.setItem(DISMISS_BANNER_KEY, '1');
        } catch {}
      }
    } catch {}
  };

  const markRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-150)));
      } catch {}
      return next;
    });
  };

  const markAllRead = () => {
    const next = new Set<string>(readIds);
    notifications.forEach((n) => next.add(n.id));
    announcements.forEach((a) => next.add(`ann-${a.id}`));
    setReadIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-150)));
    } catch {}
  };

  const unreadAlerts = useMemo(
    () => notifications.filter((n) => n.unread && !readIds.has(n.id)).length,
    [notifications, readIds]
  );

  const unreadNotices = useMemo(
    () => announcements.filter((a) => !readIds.has(`ann-${a.id}`)).length,
    [announcements, readIds]
  );

  const totalUnread = unreadAlerts + unreadNotices;

  const combinedFeed = useMemo(() => {
    const q = search.trim().toLowerCase();
    const alertRows = notifications
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q))
      .map((n) => ({
        key: n.id,
        kind: 'alert' as const,
        category: n.category,
        title: n.title,
        body: n.description,
        href: n.href,
        timestamp: n.timestamp,
        unread: n.unread && !readIds.has(n.id),
      }));

    const noticeRows = announcements
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q))
      .map((a) => ({
        key: `ann-${a.id}`,
        kind: 'notice' as const,
        category: 'notice' as const,
        title: a.title,
        body: a.body,
        href: '/portal/announcements',
        timestamp: a.createdAt,
        unread: !readIds.has(`ann-${a.id}`),
      }));

    const list =
      tab === 'alerts' ? alertRows : tab === 'notices' ? noticeRows : [...alertRows, ...noticeRows];

    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [notifications, announcements, readIds, tab, search]);

  const panelContent =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-start justify-center sm:justify-end sm:pt-16 sm:pr-5"
            role="dialog"
            aria-modal="true"
            aria-label="Your notifications"
          >
            {/* Dark opaque-tinted backdrop */}
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
              onClick={() => setOpen(false)}
            />

            {/* Clean Solid Card Sheet (matches clean notification card design) */}
            <div className="relative z-10 flex w-full sm:w-[440px] max-w-full max-h-[86dvh] sm:max-h-[82dvh] flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--color-2-mood)] shadow-2xl overflow-hidden">
              {/* Mobile Drag Pill */}
              <div className="flex justify-center pt-2.5 pb-0.5 sm:hidden">
                <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
              </div>

              {/* Clean Header */}
              <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[var(--border-hairline)] bg-[var(--surface)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--color-2-mood)]">
                    Your notifications
                  </h2>

                  <div className="flex items-center gap-1">
                    {totalUnread > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-transparent p-0 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-emerald-600 transition-colors cursor-pointer"
                        title="Mark all as read"
                        aria-label="Mark all as read"
                      >
                        <CheckCheck className="h-4 w-4" strokeWidth={1.8} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowPrefs((v) => !v)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border-none p-0 transition-colors cursor-pointer ${
                        showPrefs
                          ? 'bg-[var(--surface-subtle)] text-[#C01E30]'
                          : 'bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)]'
                      }`}
                      title="Notification settings & filter"
                      aria-label="Notification settings and filter"
                    >
                      <Settings className="h-4 w-4" strokeWidth={1.8} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-transparent p-0 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                      aria-label="Close notifications"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Segmented Pill Tabs with Count Badges */}
                <div className="mt-3 inline-flex max-w-full items-center gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] overflow-x-auto [scrollbar-width:none]">
                  {(
                    [
                      { id: 'all', label: 'View all', count: notifications.length + announcements.length },
                      { id: 'alerts', label: 'Alerts', count: notifications.length },
                      { id: 'notices', label: 'Notices', count: announcements.length },
                    ] as const
                  ).map((t) => {
                    const active = tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border-none px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--surface)] text-[var(--color-2-mood)] shadow-xs'
                            : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
                        }`}
                      >
                        <span>{t.label}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums ${
                            active
                              ? 'bg-[var(--surface-subtle)] text-[var(--color-2-mood)]'
                              : 'bg-[var(--surface)]/70 text-[var(--text-muted)]'
                          }`}
                        >
                          {t.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* One-Tap Phone Notification Opt-In (Visible right away if undecided, or inside Settings) */}
                {(perm === 'default' || showPrefs) && (
                  <div className="mt-3 space-y-2.5">
                    {perm === 'default' && (
                      <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#C01E30]/20 bg-[#C01E30]/[0.05] px-3 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <BellRing className="h-4 w-4 text-[#C01E30] shrink-0" />
                          <p className="text-xs font-medium text-[var(--color-2-mood)] leading-snug m-0">
                            Allow phone &amp; browser notifications when announcements drop.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void requestPhonePermission()}
                          className="shrink-0 rounded-lg bg-[#C01E30] border-none px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
                        >
                          Allow
                        </button>
                      </div>
                    )}

                    {perm === 'granted' && showPrefs && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Device &amp; browser alerts are active.</span>
                      </div>
                    )}

                    {perm === 'denied' && (showPrefs || !bannerDismissed) && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                        <div className="flex items-center gap-2 min-w-0">
                          <BellOff className="h-3.5 w-3.5 shrink-0" />
                          <span>Notifications are blocked in browser site settings.</span>
                        </div>
                        {!showPrefs && (
                          <button
                            type="button"
                            onClick={() => {
                              setBannerDismissed(true);
                              try {
                                localStorage.setItem(DISMISS_BANNER_KEY, '1');
                              } catch {}
                            }}
                            className="border-none bg-transparent p-0.5 cursor-pointer"
                            aria-label="Dismiss"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {showPrefs && (
                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search notifications or announcements…"
                          className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Divided List Matching Clean Feed Reference */}
              <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)] bg-[var(--surface)]">
                {combinedFeed.length === 0 ? (
                  <div className="py-14 px-5 text-center">
                    <Bell className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-45" />
                    <p className="mt-2.5 text-sm font-semibold text-[var(--color-2-mood)]">
                      You&apos;re all caught up
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {search.trim()
                        ? 'No items matched your keyword search.'
                        : 'New alerts, tasks, and cell broadcasts will appear here.'}
                    </p>
                  </div>
                ) : (
                  combinedFeed.map((item) => {
                    const iconColor =
                      item.category === 'notice' || item.category === 'birthday'
                        ? 'bg-[#C01E30]/10 text-[#C01E30]'
                        : item.category === 'recruitment'
                          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                          : item.category === 'task'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[var(--surface-subtle)] text-[var(--color-2-mood)]';

                    return (
                      <div
                        key={item.key}
                        className="px-5 py-4 hover:bg-[var(--surface-subtle)]/40 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          {/* Circular Category Avatar */}
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] ${iconColor}`}
                          >
                            {item.category === 'notice' && <Megaphone className="h-4 w-4" />}
                            {item.category === 'birthday' && <Cake className="h-4 w-4" />}
                            {item.category === 'recruitment' && <AlertCircle className="h-4 w-4" />}
                            {item.category === 'task' && <CheckCircle2 className="h-4 w-4" />}
                            {item.category === 'message' && <MessageSquare className="h-4 w-4" />}
                            {item.category === 'event' && <Calendar className="h-4 w-4" />}
                            {item.category === 'system' && <Bell className="h-4 w-4" />}
                          </div>

                          <div className="min-w-0 flex-1">
                            {/* Title + Green Unread Dot */}
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={item.href}
                                onClick={() => {
                                  markRead(item.key);
                                  setOpen(false);
                                }}
                                className="text-[13px] font-semibold text-[var(--color-2-mood)] hover:text-[#C01E30] transition-colors leading-snug"
                              >
                                {item.title}
                              </Link>
                              {item.unread && (
                                <span
                                  aria-label="Unread"
                                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                                />
                              )}
                            </div>

                            {/* Split Metadata Row: Day & Time Left | Relative Ago Right */}
                            <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                              <span>{formatDayTime(item.timestamp)}</span>
                              <span className="shrink-0">{formatRelativeAgo(item.timestamp)}</span>
                            </div>

                            {/* Crisp Soft Quote Container */}
                            {item.body && (
                              <div className="mt-2.5 rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-line border border-[var(--border-hairline)]">
                                {item.body}
                              </div>
                            )}

                            {/* Inline Quick Actions */}
                            <div className="mt-2.5 flex items-center gap-2">
                              <Link
                                href={item.href}
                                onClick={() => {
                                  markRead(item.key);
                                  setOpen(false);
                                }}
                                className="inline-flex items-center rounded-lg bg-[var(--color-2-mood)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-1-mood)] hover:opacity-90 transition-opacity"
                              >
                                {item.kind === 'notice' ? 'View Archive' : 'Open'}
                              </Link>
                              {item.unread && (
                                <button
                                  type="button"
                                  onClick={() => markRead(item.key)}
                                  className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] cursor-pointer"
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Clean Footer */}
              <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-3 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  {perm === 'granted' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Phone alerts active</span>
                    </>
                  ) : (
                    'Tap gear icon for filters & alerts'
                  )}
                </span>
                <Link
                  href="/portal/announcements"
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold text-[#C01E30] hover:underline"
                >
                  All announcements →
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative shrink-0 z-20 flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          variant === 'workspace'
            ? 'relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8]/90 dark:bg-[#242321]/90 p-0 text-[#55534E] dark:text-[#B5B0A8] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.06)] hover:text-[#202020] dark:hover:text-[#F4F3EF] hover:border-black/20 transition-all duration-150 cursor-pointer shrink-0'
            : 'relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 text-[var(--color-2-mood)] hover:border-[var(--border-strong)] hover:text-[#C01E30] transition-colors cursor-pointer shrink-0'
        }
        aria-label="View notifications and announcements"
      >
        <Bell className="h-4 w-4 shrink-0" strokeWidth={1.6} />
        {totalUnread > 0 && (
          <span
            className={
              variant === 'workspace'
                ? 'absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#C51E2E] text-[10px] font-medium text-white tabular-nums'
                : 'absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#C01E30] text-[9px] font-bold text-white'
            }
          >
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {panelContent}

      {mounted && !open && showAskToast && perm === 'default' && !bannerDismissed
        ? createPortal(
            <div
              role="region"
              aria-label="Enable device notifications"
              className="fixed bottom-20 md:bottom-5 inset-x-3 sm:left-auto sm:right-5 sm:w-[360px] z-[90] flex items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-3 text-[var(--color-2-mood)] shadow-xl"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
                  <BellRing className="h-4 w-4" strokeWidth={1.6} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight m-0">Enable phone alerts?</p>
                  <p className="text-xs text-[var(--text-muted)] truncate m-0">
                    Get EDC announcements &amp; pass updates
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void requestPhonePermission()}
                  className="rounded-lg bg-[#C01E30] border-none px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
                >
                  Allow
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAskToast(false);
                    setBannerDismissed(true);
                    try {
                      localStorage.setItem(DISMISS_BANNER_KEY, '1');
                    } catch {}
                  }}
                  className="rounded-lg border-none bg-transparent p-1.5 text-[var(--text-muted)] hover:text-[var(--color-2-mood)] cursor-pointer"
                  aria-label="Dismiss notification prompt"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

export default NotificationsDrawer;
