'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Play,
  Radio,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type {
  PublicEvent,
  PublicGalleryHighlight,
} from '../../lib/events/events';
import { eventAvailability } from '../../lib/events/lifecycle';
import {
  downloadCertificatePdf,
  downloadCertificatePng,
} from '../../lib/certificates/renderCertificate';
import type { IssuedCertificateItem } from '../../lib/certificates/types';
import { CertificatePreviewModal } from '../certificates/CertificatePreviewModal';
import { CardGridSkeleton } from '../ui/Skeleton';
import { ShareSheet } from '../ui/ShareSheet';
import SummitMediaGallery from './SummitMediaGallery';

export type EventsTabKey = 'all' | 'live' | 'past' | 'certificates';

const VALID_TABS: ReadonlySet<string> = new Set([
  'all',
  'live',
  'past',
  'certificates',
]);

const PAST_EDITIONS = [
  {
    title: 'E-Summit 2025',
    dates: 'Annual Conclave',
    desc: 'Central India’s premier student entrepreneurship summit featuring venture pitches, fireside keynotes, and founder circles.',
  },
  {
    title: 'E-Summit 2024 & 2023',
    dates: 'Pioneering Editions',
    desc: 'Established the student venture ecosystem at Acropolis with over 100+ startups evaluated and dozens of angel interactions.',
  },
  {
    title: 'TEDx Acropolis & TEDx Vijaynagar',
    dates: 'Ideas Worth Spreading',
    desc: 'Curated platforms bringing together artists, tech pioneers, and social innovators for thought-provoking talks.',
  },
  {
    title: 'Kriyeta National Hackathon',
    dates: 'Product Prototyping',
    desc: 'Over 48 hours of relentless engineering and design, turning student ideas into demonstrable working MVP code.',
  },
];

function resolveMediaUrl(ref?: string | null, width?: number): string | null {
  if (!ref) return null;
  const trimmed = ref.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const endpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT?.replace(
    /\/+$/,
    ''
  );
  if (!endpoint || endpoint.includes('your_imagekit_id')) {
    return trimmed.startsWith('/') ? trimmed : null;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const widthParam = width && width > 0 ? `,w-${Math.round(width)}` : '';
  return `${endpoint}${normalizedPath}?tr=f-auto,q-80${widthParam}`;
}

function formatEventDate(iso: string | null): string {
  if (!iso) return 'Date TBA';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Date TBA';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function toTimestamp(iso: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

type PublicEventCardItem = PublicEvent & { posterUrl?: string | null };

function EventCard({
  ev,
  variant,
}: {
  ev: PublicEventCardItem;
  variant: 'live' | 'upcoming' | 'concluded' | 'cancelled';
}) {
  const posterUrl = ev.posterUrl ?? resolveMediaUrl(ev.poster_ref, 720);
  const eventHref = `/events/${ev.slug}`;

  return (
    <article
      className={`group rounded-2xl border p-5 sm:p-6 flex flex-col justify-between transition-all ${
        variant === 'live'
          ? 'border-emerald-500/35 bg-emerald-500/[0.04] hover:border-emerald-500/60'
          : variant === 'cancelled'
            ? 'border-rose-500/30 bg-rose-500/[0.04] hover:border-rose-500/50'
            : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          {variant === 'live' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
              <Radio className="h-3 w-3" />
              Live Now
            </span>
          )}
          {variant === 'upcoming' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87] border border-[#C01E30]/20">
              <Sparkles className="h-3 w-3" />
              Upcoming
            </span>
          )}
          {variant === 'concluded' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] border border-[var(--border-hairline)]">
              <CheckCircle2 className="h-3 w-3 text-[var(--text-muted)]" />
              Concluded
            </span>
          )}
          {variant === 'cancelled' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              Cancelled / Rescheduled
            </span>
          )}

          {ev.event_kind === 'flagship' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {ev.sub_events_count && ev.sub_events_count > 0
                ? `Multi-Day · ${ev.sub_events_count} Sub-Events`
                : 'Multi-Day'}
            </span>
          )}

          {variant !== 'concluded' && variant !== 'cancelled' && (
            <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
              {ev.is_paid && ev.fee_amount ? `₹${ev.fee_amount}` : 'Free entry'}
            </span>
          )}
        </div>

        {posterUrl && (
          <Link
            href={eventHref}
            className="block aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={posterUrl}
              alt={ev.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </Link>
        )}

        <Link href={eventHref} className="block space-y-1.5 no-underline">
          <h3
            className={`text-base sm:text-lg font-bold tracking-tight text-[var(--color-2-mood)] leading-snug ${
              variant === 'cancelled'
                ? 'line-through opacity-80'
                : 'group-hover:text-[#C01E30] transition-colors'
            }`}
          >
            {ev.title}
          </h3>
          {(variant === 'cancelled'
            ? ev.cancellation_reason || ev.summary
            : ev.summary) && (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
              {variant === 'cancelled'
                ? ev.cancellation_reason || ev.summary
                : ev.summary}
            </p>
          )}
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="h-3.5 w-3.5 text-[#C01E30]" />
            <span>{formatEventDate(ev.starts_at)}</span>
          </span>
          {ev.venue && (
            <span className="inline-flex items-center gap-1.5 truncate max-w-[190px]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate">{ev.venue}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ShareSheet
            url={`/e/${ev.id}`}
            title={ev.title}
            triggerLabel=""
            triggerClassName="inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] hover:border-[#C01E30]/40 transition-colors cursor-pointer"
          />

          {variant === 'live' && (
            <Link
              href={`/events/${ev.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <span>Live &amp; check-in</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}

          {variant === 'upcoming' && (
            <Link
              href={`/events/${ev.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C01E30] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625]"
            >
              <span>Reserve pass</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}

          {variant === 'concluded' && (
            <Link
              href={`/events/${ev.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:border-[#C01E30]/50 hover:text-[#C01E30]"
            >
              <span>Event recap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}

          {variant === 'cancelled' && (
            <Link
              href={`/events/${ev.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
            >
              <span>Read advisory</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

interface PublicEventsClientProps {
  events: PublicEventCardItem[];
  highlights: PublicGalleryHighlight[];
}

export function PublicEventsClient({
  events,
  highlights,
}: PublicEventsClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const tabParam = searchParams.get('tab');
  const activeTab: EventsTabKey =
    tabParam && VALID_TABS.has(tabParam) ? (tabParam as EventsTabKey) : 'all';

  // My Certificates lazy state
  const [certsLoaded, setCertsLoaded] = useState(false);
  const [certsLoading, setCertsLoading] = useState(false);
  const [certsAuth, setCertsAuth] = useState<boolean | null>(null);
  const [certsError, setCertsError] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<IssuedCertificateItem[]>([]);
  const [previewCert, setPreviewCert] = useState<IssuedCertificateItem | null>(
    null
  );
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  // Gallery lightbox state
  const [activeHighlight, setActiveHighlight] =
    useState<PublicGalleryHighlight | null>(null);

  const setTab = useCallback(
    (nextTab: EventsTabKey) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextTab === 'all') {
        params.delete('tab');
      } else {
        params.set('tab', nextTab);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams]
  );

  const loadMyCertificates = useCallback(async () => {
    setCertsLoading(true);
    setCertsError(null);
    try {
      const res = await fetch('/api/certificates/mine', {
        cache: 'no-store',
      });
      if (res.status === 401) {
        setCertsAuth(false);
        setCertificates([]);
        setCertsLoaded(true);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load your certificates.');
      }
      if (data && data.authenticated === false) {
        setCertsAuth(false);
        setCertificates([]);
      } else {
        setCertsAuth(true);
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.certificates)
            ? data.certificates
            : [];
        setCertificates(list);
      }
      setCertsLoaded(true);
    } catch (err) {
      setCertsError(
        err instanceof Error ? err.message : 'Unable to load certificates.'
      );
    } finally {
      setCertsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'certificates' && !certsLoaded && !certsLoading) {
      loadMyCertificates();
    }
  }, [activeTab, certsLoaded, certsLoading, loadMyCertificates]);

  useEffect(() => {
    if (!activeHighlight) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveHighlight(null);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeHighlight]);

  const { liveEvents, upcomingEvents, pastEvents, cancelledEvents } =
    useMemo(() => {
      const live: PublicEvent[] = [];
      const upcoming: PublicEvent[] = [];
      const past: PublicEvent[] = [];
      const cancelled: PublicEvent[] = [];

      for (const ev of events) {
        if (ev.status === 'draft' || ev.event_kind === 'sub_event') continue;
        const { lifecycle } = eventAvailability(ev);
        if (ev.status === 'cancelled' || lifecycle === 'cancelled') {
          cancelled.push(ev);
        } else if (lifecycle === 'ongoing') {
          live.push(ev);
        } else if (lifecycle === 'upcoming') {
          upcoming.push(ev);
        } else {
          past.push(ev);
        }
      }

      upcoming.sort((a, b) => {
        const ta = toTimestamp(a.starts_at);
        const tb = toTimestamp(b.starts_at);
        if (ta === 0 && tb === 0) return 0;
        if (ta === 0) return 1;
        if (tb === 0) return -1;
        return ta - tb;
      });

      past.sort(
        (a, b) =>
          toTimestamp(b.starts_at || b.ends_at) -
          toTimestamp(a.starts_at || a.ends_at)
      );

      return {
        liveEvents: live,
        upcomingEvents: upcoming,
        pastEvents: past,
        cancelledEvents: cancelled,
      };
    }, [events]);

  const liveAndUpcomingCount = liveEvents.length + upcomingEvents.length;

  const handleCertDownload = async (
    cert: IssuedCertificateItem,
    format: 'png' | 'pdf'
  ) => {
    const key = `${cert.id}:${format}`;
    if (downloadingKey) return;
    setDownloadingKey(key);
    try {
      if (format === 'png') {
        await downloadCertificatePng(cert);
      } else {
        await downloadCertificatePdf(cert);
      }
    } finally {
      setDownloadingKey(null);
    }
  };

  const tabs: Array<{ id: EventsTabKey; label: string; count?: number }> = [
    {
      id: 'all',
      label: 'All Events',
      count: liveAndUpcomingCount + pastEvents.length,
    },
    {
      id: 'live',
      label: 'Live & Upcoming',
      count: liveAndUpcomingCount,
    },
    {
      id: 'past',
      label: 'Past Concluded',
      count: pastEvents.length,
    },
    {
      id: 'certificates',
      label: 'My Certificates',
    },
  ];

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Filter Tab Bar */}
      <div
        role="tablist"
        aria-label="Events filter"
        className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1.5 no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(tab.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                  : 'bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--color-2-mood)]'
              }`}
            >
              {tab.id === 'certificates' && <Award className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    isActive
                      ? 'bg-[var(--color-1-mood)]/15 text-[var(--color-1-mood)]'
                      : 'bg-[var(--surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: ALL EVENTS or LIVE & UPCOMING */}
      {(activeTab === 'all' || activeTab === 'live') && (
        <div className="space-y-8">
          {/* Live Events */}
          {liveEvents.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <h2 className="text-xs font-semibold tracking-wide uppercase text-emerald-600 dark:text-emerald-400">
                  Happening Live Right Now
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {liveEvents.map((ev) => (
                  <EventCard key={ev.id} ev={ev} variant="live" />
                ))}
              </div>
            </section>
          )}

          {/* Upcoming Events */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-bold text-[var(--color-2-mood)] tracking-tight m-0">
                  {liveEvents.length > 0
                    ? 'Upcoming Conclaves & Arenas'
                    : 'Live & Upcoming Conclaves'}
                </h2>
                <p className="text-xs text-[var(--text-muted)] m-0">
                  Secure your delegate pass for Central India’s premier venture
                  summits.
                </p>
              </div>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {upcomingEvents.map((ev) => (
                  <EventCard key={ev.id} ev={ev} variant="upcoming" />
                ))}
              </div>
            ) : liveEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/40 p-8 text-center">
                <Calendar className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
                <h3 className="mt-3 text-sm font-semibold text-[var(--color-2-mood)]">
                  Announcements pending
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)] max-w-md mx-auto">
                  New event tracks are being finalized by the Core Team. Explore
                  past concluded editions or highlights below.
                </p>
              </div>
            ) : null}
          </section>

          {/* Institutional Flagship Tracks (only when Live & Upcoming or All) */}
          {activeTab === 'live' && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Ticket className="h-4 w-4 text-[#C01E30]" />
                    <h3 className="text-sm font-bold text-[var(--color-2-mood)] m-0">
                      PitchBiz Investment Arena
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed m-0">
                    Direct live pitching desk before angel investors and venture
                    scouts across Central India.
                  </p>
                </div>
                <Link
                  href="/#summit-2026"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#C01E30] hover:underline"
                >
                  <span>Learn more</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#C01E30]" />
                    <h3 className="text-sm font-bold text-[var(--color-2-mood)] m-0">
                      AIIH Incubation Hub
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed m-0">
                    Structured pre-incubation taking student prototypes from lab
                    workbench to incorporation and DPIIT recognition.
                  </p>
                </div>
                <Link
                  href="/about"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#C01E30] hover:underline"
                >
                  <span>Explore pipeline</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB: PAST CONCLUDED (also appended below Live/Upcoming in ALL tab) */}
      {(activeTab === 'all' || activeTab === 'past') && (
        <section
          className={`space-y-4 ${
            activeTab === 'all'
              ? 'pt-6 border-t border-[var(--border-hairline)]'
              : ''
          }`}
        >
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--color-2-mood)] tracking-tight m-0">
              Past Concluded Events
            </h2>
            <p className="text-xs text-[var(--text-muted)] m-0">
              Completed summits, hackathons, and workshops — open any edition to
              view its recap, speakers, and highlights.
            </p>
          </div>

          {pastEvents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {pastEvents.map((ev) => (
                <EventCard key={ev.id} ev={ev} variant="concluded" />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
              <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">
                No concluded events archived yet.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Cancelled Advisories (shown in All / Live / Past when present) */}
      {activeTab !== 'certificates' && cancelledEvents.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-[var(--border-hairline)]">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-[var(--color-2-mood)] tracking-tight m-0">
              Rescheduled &amp; Cancelled Conclaves
            </h2>
            <p className="text-xs text-[var(--text-muted)] m-0">
              Transparent institutional notices for cancelled or postponed
              summits and masterclasses.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cancelledEvents.map((ev) => (
              <EventCard key={ev.id} ev={ev} variant="cancelled" />
            ))}
          </div>
        </section>
      )}

      {/* TAB: MY CERTIFICATES */}
      {activeTab === 'certificates' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-[var(--color-2-mood)] tracking-tight m-0">
                My Verified Certificates
              </h2>
              <p className="text-xs text-[var(--text-muted)] m-0">
                Preview and download official PNG or print-ready PDF credentials
                for attended EDC Acropolis events.
              </p>
            </div>
            {certsAuth && (
              <Link
                href="/portal/certificates"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C01E30] hover:underline"
              >
                <span>Open Portal Credentials</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {certsLoading ? (
            <CardGridSkeleton count={3} />
          ) : certsError ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/[0.04] p-6 text-center space-y-3">
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {certsError}
              </p>
              <button
                type="button"
                onClick={loadMyCertificates}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E1625]"
              >
                Retry
              </button>
            </div>
          ) : certsAuth === false ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-8 sm:p-10 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#C01E30]/10 text-[#C01E30]">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[var(--color-2-mood)]">
                  Sign in to view your certificates
                </h3>
                <p className="mx-auto max-w-md text-xs sm:text-sm text-[var(--text-secondary)]">
                  Sign in with your participant account to preview and download
                  your verified EDC Acropolis event certificates.
                </p>
              </div>
              <Link
                href="/account?next=/events%3Ftab%3Dcertificates"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C01E30] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625]"
              >
                <span>Sign in to My Certificates</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : certificates.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-8 sm:p-10 text-center space-y-3">
              <Award className="mx-auto h-10 w-10 text-[var(--text-muted)] opacity-70" />
              <h3 className="text-sm font-semibold text-[var(--color-2-mood)]">
                No certificates issued yet
              </h3>
              <p className="mx-auto max-w-sm text-xs text-[var(--text-secondary)]">
                Your certificates will appear here once attendance is verified
                and event leads issue credentials.
              </p>
              <button
                type="button"
                onClick={() => setTab('live')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#C01E30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E1625]"
              >
                Browse Live &amp; Upcoming
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {(() => {
                const standaloneCerts: IssuedCertificateItem[] = [];
                const groupedCerts = new Map<string, IssuedCertificateItem[]>();
                for (const cert of certificates) {
                  if (cert.parent_event_title) {
                    const list = groupedCerts.get(cert.parent_event_title) ?? [];
                    list.push(cert);
                    groupedCerts.set(cert.parent_event_title, list);
                  } else {
                    standaloneCerts.push(cert);
                  }
                }

                const renderCertCard = (cert: IssuedCertificateItem) => {
                  const pngLoading = downloadingKey === `${cert.id}:png`;
                  const pdfLoading = downloadingKey === `${cert.id}:pdf`;
                  const displayDate = formatEventDate(
                    cert.event_date || cert.issued_at
                  );

                  return (
                    <article
                      key={cert.id}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 flex flex-col justify-between space-y-4 transition-all hover:border-[var(--border-strong)]"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C01E30] dark:text-[#E67C87]">
                            <Award className="h-3 w-3" />
                            <span>{cert.category_label || cert.title}</span>
                          </span>
                          <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums truncate">
                            {cert.certificate_code}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-[var(--color-2-mood)] leading-snug">
                            {cert.event_title}
                          </h3>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            Recipient:{' '}
                            <strong className="font-semibold text-[var(--color-2-mood)]">
                              {cert.recipient_name}
                            </strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <Calendar className="h-3.5 w-3.5 text-[#C01E30]" />
                          <span>{displayDate}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-3.5">
                        <button
                          type="button"
                          onClick={() => setPreviewCert(cert)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:bg-[var(--surface)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCertDownload(cert, 'png')}
                          disabled={Boolean(downloadingKey)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-2 text-xs font-semibold text-[var(--color-2-mood)] transition-colors hover:bg-[var(--surface-subtle)] disabled:opacity-50"
                        >
                          {pngLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCertDownload(cert, 'pdf')}
                          disabled={Boolean(downloadingKey)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#C01E30] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9E1625] disabled:opacity-50"
                        >
                          {pdfLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileText className="h-3.5 w-3.5" />
                          )}
                          <span>PDF</span>
                        </button>
                      </div>
                    </article>
                  );
                };

                return (
                  <>
                    {Array.from(groupedCerts.entries()).map(([parentTitle, group]) => (
                      <div key={parentTitle} className="space-y-4">
                        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-2">
                          <span className="h-3.5 w-1 rounded-full bg-[#C01E30]" aria-hidden="true" />
                          <h3 className="text-sm font-bold tracking-tight text-[var(--color-2-mood)]">
                            {parentTitle}
                          </h3>
                          <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                            {group.length}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {group.map(renderCertCard)}
                        </div>
                      </div>
                    ))}

                    {standaloneCerts.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {standaloneCerts.map(renderCertCard)}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </section>
      )}

      {/* BOTTOM SECTION: GALLERY & HIGHLIGHTS */}
      {highlights.length > 0 ? (
        <section className="space-y-5 pt-6 border-t border-[var(--border-hairline)]">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-2-mood)] tracking-tight m-0">
              Gallery &amp; Highlights
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-[65ch] m-0">
              Published moments, keynote captures, and event recaps from across
              EDC Acropolis conclaves.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {highlights.map((item) => {
              const mediaUrl = resolveMediaUrl(item.media_ref, 720) || item.media_ref;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveHighlight(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveHighlight(item);
                    }
                  }}
                  className="group cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden transition-all hover:border-[#C01E30]/50 hover:shadow-md flex flex-col justify-between"
                >
                  <div className="relative aspect-[16/10] w-full bg-[var(--surface-subtle)] overflow-hidden flex items-center justify-center">
                    {item.media_type === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-neutral-900 text-white">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C01E30]">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                        <span className="text-[11px] font-semibold text-white/80">
                          Video Highlight
                        </span>
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm border border-white/15 max-w-[85%] truncate">
                      {item.media_type === 'video' ? (
                        <Play className="h-3 w-3 shrink-0 fill-current" />
                      ) : (
                        <ImageIcon className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">{item.event_title}</span>
                    </span>
                  </div>

                  <div className="p-4 space-y-1 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-[#C01E30] truncate m-0">
                        {item.event_title}
                      </p>
                      <h3 className="mt-1 text-sm font-bold text-[var(--color-2-mood)] line-clamp-2 leading-snug group-hover:text-[#C01E30] transition-colors">
                        {item.title}
                      </h3>
                    </div>
                    {item.caption && (
                      <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-2 m-0">
                        {item.caption}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <SummitMediaGallery />
      )}

      {/* Historical Conclave Editions */}
      <section className="space-y-5 pt-6 border-t border-[var(--border-hairline)]">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-[var(--color-2-mood)] tracking-tight m-0">
            Institutional Milestones &amp; Flagship Legacy
          </h2>
          <p className="text-xs text-[var(--text-muted)] m-0">
            A historical timeline of student entrepreneurship milestones at
            Acropolis Indore.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PAST_EDITIONS.map((ed) => (
            <div
              key={ed.title}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/50 p-5 space-y-2 hover:border-[var(--border-strong)] transition-colors"
            >
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {ed.dates}
              </span>
              <h3 className="text-sm font-semibold text-[var(--color-2-mood)]">
                {ed.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {ed.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      {activeHighlight && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => setActiveHighlight(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeHighlight.title}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {activeHighlight.event_slug ? (
                    <Link
                      href={`/events/${activeHighlight.event_slug}`}
                      className="rounded-full bg-[#C01E30]/15 px-2.5 py-0.5 text-xs font-semibold text-[#C01E30] hover:underline"
                    >
                      {activeHighlight.event_title}
                    </Link>
                  ) : (
                    <span className="rounded-full bg-[#C01E30]/15 px-2.5 py-0.5 text-xs font-semibold text-[#C01E30]">
                      {activeHighlight.event_title}
                    </span>
                  )}
                  {activeHighlight.event_starts_at && (
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatEventDate(activeHighlight.event_starts_at)}
                    </span>
                  )}
                </div>
                <h3 className="truncate text-sm sm:text-base font-bold text-[var(--color-2-mood)]">
                  {activeHighlight.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveHighlight(null)}
                aria-label="Close highlight preview"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--color-2-mood)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex aspect-[16/9] w-full items-center justify-center bg-black">
              {activeHighlight.media_type === 'video' ? (
                <div className="flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#C01E30]">
                    <Play className="h-6 w-6 fill-current ml-0.5" />
                  </div>
                  <p className="max-w-md text-xs text-white/75">
                    {activeHighlight.caption ||
                      'Open this event highlight clip in a new tab.'}
                  </p>
                  <a
                    href={
                      resolveMediaUrl(activeHighlight.media_ref) ||
                      activeHighlight.media_ref
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200"
                  >
                    Watch Highlight ↗
                  </a>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    resolveMediaUrl(activeHighlight.media_ref) ||
                    activeHighlight.media_ref
                  }
                  alt={activeHighlight.title}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                {activeHighlight.caption || activeHighlight.event_title}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {activeHighlight.event_slug && (
                  <Link
                    href={`/events/${activeHighlight.event_slug}`}
                    className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--color-2-mood)] hover:bg-[var(--surface-subtle)]"
                  >
                    View Event →
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Preview Modal */}
      <CertificatePreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
}
