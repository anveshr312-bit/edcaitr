'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Search,
  X,
} from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  category: 'system' | 'recruitment' | 'task' | 'message' | 'event';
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

export function NotificationsDrawer() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'alerts' | 'notices'>('all');
  const [search, setSearch] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [role, setRole] = useState<string>('guest');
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
      const timer = window.setTimeout(() => setShowAskToast(true), 2200);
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

  // Poll /api/notifications cleanly and notify via OS Notification API when new items arrive
  useEffect(() => {
    let active = true;

    const fetchNotifs = async () => {
      try {
        const res = await fetch('/api/notifications', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;

        const nextNotifs: NotificationItem[] = data.notifications || [];
        const nextAnnouncements: AnnouncementItem[] = data.announcements || [];
        setNotifications(nextNotifs);
        setAnnouncements(nextAnnouncements);
        setRole(data.role || 'guest');

        // Dispatch native OS notification only for genuinely new unseen items after initial seed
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

    void fetchNotifs();
    const interval = setInterval(fetchNotifs, 45000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [showSystemAlert]);

  // Escape key & scroll lock while drawer is open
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
          'EDC AITR Notifications Enabled',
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

  const q = search.trim().toLowerCase();
  const filteredAlerts = useMemo(
    () =>
      notifications.filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q)
      ),
    [notifications, q]
  );

  const filteredNotices = useMemo(
    () =>
      announcements.filter(
        (a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q)
      ),
    [announcements, q]
  );

  const drawerContent =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end items-end sm:items-stretch"
            role="dialog"
            aria-modal="true"
            aria-label="Notifications & Announcements"
          >
            {/* Dark solid scrim behind drawer */}
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
              onClick={() => setOpen(false)}
            />

            {/* Opaque full-height drawer on desktop / tall bottom sheet on mobile */}
            <div className="relative z-10 flex w-full sm:w-[420px] max-w-full h-[88dvh] sm:h-dvh flex-col rounded-t-2xl sm:rounded-none sm:rounded-l-2xl border-t sm:border-t-0 sm:border-l border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--color-2-mood)] shadow-2xl overflow-hidden">
              {/* Mobile Drag Handle */}
              <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
                <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
              </div>

              {/* Sticky Drawer Header */}
              <div className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--surface)] px-4 pt-3 pb-3 sm:px-5 sm:pt-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
                      <Bell className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--color-2-mood)]">
                        Notifications &amp; Notices
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)] capitalize">
                        {role.replace('_', ' ')} feed · {totalUnread} unread
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {totalUnread > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                        title="Mark all as read"
                      >
                        <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Mark read</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] transition-colors cursor-pointer"
                      aria-label="Close notifications"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Browser / Phone OS Permission Prompt */}
                {perm === 'default' && (
                  <div className="mt-3 flex items-center justify-between gap-2.5 rounded-xl border border-[#C01E30]/25 bg-[#C01E30]/[0.06] px-3 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <BellRing className="h-4 w-4 text-[#C01E30] shrink-0" strokeWidth={1.75} />
                      <p className="text-[11px] leading-snug text-[var(--color-2-mood)]">
                        Enable phone &amp; browser alerts for instant event announcements.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void requestPhonePermission()}
                      className="shrink-0 rounded-lg bg-[#C01E30] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
                    >
                      Allow
                    </button>
                  </div>
                )}

                {perm === 'denied' && !bannerDismissed && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                    <div className="flex items-center gap-2 min-w-0">
                      <BellOff className="h-3.5 w-3.5 shrink-0" />
                      <span>Notifications blocked in browser site settings.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBannerDismissed(true);
                        try {
                          localStorage.setItem(DISMISS_BANNER_KEY, '1');
                        } catch {}
                      }}
                      className="shrink-0 p-0.5 hover:opacity-75"
                      aria-label="Dismiss notice"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Filter Tabs + Quick Search */}
                <div className="mt-3 flex flex-col gap-2">
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]">
                    {(
                      [
                        { id: 'all', label: `All (${notifications.length + announcements.length})` },
                        { id: 'alerts', label: `Alerts (${notifications.length})` },
                        { id: 'notices', label: `Notices (${announcements.length})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          tab === t.id
                            ? 'bg-[var(--surface)] text-[var(--color-2-mood)] shadow-xs border border-[var(--border-hairline)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {notifications.length + announcements.length > 3 && (
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Filter announcements or alerts…"
                        className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Scrollable Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5 space-y-2.5 bg-[var(--surface)]">
                {(tab === 'all' || tab === 'alerts') && filteredAlerts.length > 0 && (
                  <div className="space-y-2">
                    {tab === 'all' && (
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] pt-1">
                        Role Alerts
                      </p>
                    )}
                    {filteredAlerts.map((n) => {
                      const isRead = !n.unread || readIds.has(n.id);
                      return (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => {
                            markRead(n.id);
                            setOpen(false);
                          }}
                          className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                            isRead
                              ? 'border-[var(--border-hairline)] bg-[var(--surface)] opacity-80 hover:opacity-100'
                              : 'border-[#C01E30]/30 bg-[var(--surface-subtle)] hover:border-[#C01E30]'
                          }`}
                        >
                          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
                            {n.category === 'recruitment' && <AlertCircle className="h-3.5 w-3.5" />}
                            {n.category === 'task' && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {n.category === 'message' && <MessageSquare className="h-3.5 w-3.5" />}
                            {n.category === 'event' && <Calendar className="h-3.5 w-3.5" />}
                            {n.category === 'system' && <Bell className="h-3.5 w-3.5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[var(--color-2-mood)] truncate">
                                {n.title}
                              </p>
                              {!isRead && (
                                <span className="h-2 w-2 rounded-full bg-[#C01E30] shrink-0" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                              {n.description}
                            </p>
                            <span className="mt-1 block font-mono text-[10px] text-[var(--text-muted)]">
                              {new Date(n.timestamp).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {(tab === 'all' || tab === 'notices') && filteredNotices.length > 0 && (
                  <div className="space-y-2">
                    {tab === 'all' && (
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] pt-2">
                        Cell Announcements
                      </p>
                    )}
                    {filteredNotices.map((a) => {
                      const annKey = `ann-${a.id}`;
                      const isRead = readIds.has(annKey);
                      return (
                        <div
                          key={a.id}
                          onClick={() => markRead(annKey)}
                          className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                            isRead
                              ? 'border-[var(--border-hairline)] bg-[var(--surface)] opacity-85'
                              : 'border-[var(--border-strong)] bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Megaphone className="h-3.5 w-3.5 text-[#C01E30] shrink-0" />
                              <h3 className="text-xs font-semibold text-[var(--color-2-mood)] truncate">
                                {a.title}
                              </h3>
                            </div>
                            <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                              {new Date(a.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                            {a.body}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {((tab === 'alerts' && filteredAlerts.length === 0) ||
                  (tab === 'notices' && filteredNotices.length === 0) ||
                  (tab === 'all' && filteredAlerts.length === 0 && filteredNotices.length === 0)) && (
                  <div className="py-12 text-center">
                    <Bell className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-50" />
                    <p className="mt-2.5 text-xs font-medium text-[var(--color-2-mood)]">
                      No matching notifications
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {q ? 'Try a different filter keyword.' : 'You are completely caught up.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Sticky Footer Action */}
              <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {perm === 'granted' ? '✓ Device alerts active' : 'In-app & email alerts'}
                </span>
                <Link
                  href="/portal/announcements"
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold text-[#C01E30] hover:underline"
                >
                  Full archive →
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
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--color-2-mood)] hover:border-[var(--border-strong)] hover:text-[#C01E30] transition-colors cursor-pointer shrink-0"
        aria-label="View notifications and announcements"
      >
        <Bell className="h-4 w-4 shrink-0" strokeWidth={1.6} />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#C01E30] text-[9px] font-bold text-white">
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {drawerContent}

      {mounted && !open && showAskToast && perm === 'default' && !bannerDismissed
        ? createPortal(
            <div
              role="region"
              aria-label="Enable device notifications"
              className="fixed bottom-4 inset-x-3 sm:left-auto sm:right-5 sm:w-[360px] z-[90] flex items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-3 text-[var(--color-2-mood)] shadow-xl"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
                  <BellRing className="h-4 w-4" strokeWidth={1.6} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight">Enable phone alerts?</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Get EDC announcements &amp; pass updates
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void requestPhonePermission()}
                  className="rounded-lg bg-[#C01E30] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9E1625] transition-colors cursor-pointer"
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
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--color-2-mood)] cursor-pointer"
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
