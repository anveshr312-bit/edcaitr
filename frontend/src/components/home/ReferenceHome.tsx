'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Handshake,
  MapPin,
} from 'lucide-react';
import { useMotionSystem } from '../../context/MotionContext';
import {
  IMPACT_METRICS,
  INITIATIVES,
  PAST_SPEAKERS,
  PAST_INVESTORS,
  PARTNER_ORGANIZATIONS,
  type Guest,
} from '../../data/seedData';
import { eventAvailability } from '../../lib/events/lifecycle';
import type { PublicEvent } from '../../lib/events/events';
import { AccordionGallery } from '../ui/AccordionGallery';
import { useHomeViewport } from './HomeHeroDrift';
import { GuestCoverflow } from '../ui/GuestCoverflow';
import Smooth3DSlideshow, { type Slide } from '../ui/Smooth3DSlideshow';
import defaultSiteContent from '../../data/siteContent.json';
import { fetchSiteContentCached } from '../../lib/clientCache';

import { LogoLoop, type LogoNodeItem } from '../ui/LogoLoop';
import { RollingStat } from '../ui/RollingStat';

function formatEventDate(value: string | null) {
  if (!value) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function formatEventTime(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function getPartnerMonogram(name: string) {
  const parts = name.replace(/[()]/g, '').split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function getInitials(name: string) {
  const clean = name.replace(/^(Dr\.|Prof\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ED';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export default function ReferenceHome({ events }: { events: PublicEvent[] }) {
  const { reducedMotion } = useMotionSystem();
  const [activeInitiativeIndex, setActiveInitiativeIndex] = useState(0);
  const [mobileFeaturedInitIndex, setMobileFeaturedInitIndex] = useState(0);
  const [mobileSpeakerIndex, setMobileSpeakerIndex] = useState(0);
  const [selectedAgendaDate, setSelectedAgendaDate] = useState<string>('all');
  const viewport = useHomeViewport();
  const [content, setContent] = useState(defaultSiteContent);

  useEffect(() => {
    let active = true;
    void fetchSiteContentCached().then((data) => {
      if (active && data && data.summit) setContent(data);
    });
    return () => { active = false; };
  }, []);

  const summitConfig = content.summit || defaultSiteContent.summit;
  const visibility = (content as any).sectionVisibility || defaultSiteContent.sectionVisibility || {};
  const speakersList = (content.speakers || PAST_SPEAKERS) as Guest[];
  const investorsList = (content.investors || PAST_INVESTORS) as Guest[];
  const initiativesList = (content.initiatives || INITIATIVES) as any[];
  const metricsList = (content.metrics || IMPACT_METRICS) as any[];

  const fokusEvent = events.find((event) => event.slug === (summitConfig.slug || 'fokus-x-e-summit-2026'));
  const [partnersPaused, setPartnersPaused] = useState(false);
  const currentEvents = events.filter(event => ['ongoing', 'upcoming'].includes(eventAvailability(event).lifecycle));
  const activeInitiative = initiativesList[activeInitiativeIndex] ?? initiativesList[0];

  const agendaDateGroups = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        key: string;
        weekday: string;
        dayNum: string;
        monthShort: string;
        fullLabel: string;
        sortTs: number;
        items: PublicEvent[];
      }
    >();

    for (const ev of currentEvents) {
      if (!ev.starts_at) {
        const key = 'tba';
        const existing = groupsMap.get(key);
        if (existing) {
          existing.items.push(ev);
        } else {
          groupsMap.set(key, {
            key,
            weekday: 'Soon',
            dayNum: 'TBA',
            monthShort: '',
            fullLabel: 'Dates to be Announced',
            sortTs: Number.MAX_SAFE_INTEGER,
            items: [ev],
          });
        }
        continue;
      }

      const d = new Date(ev.starts_at);
      if (Number.isNaN(d.getTime())) continue;
      const parts = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kolkata',
      }).format(d);
      const existing = groupsMap.get(parts);
      if (existing) {
        existing.items.push(ev);
      } else {
        groupsMap.set(parts, {
          key: parts,
          weekday: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(d),
          dayNum: new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' }).format(d),
          monthShort: new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }).format(d),
          fullLabel: new Intl.DateTimeFormat('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Asia/Kolkata',
          }).format(d),
          sortTs: d.getTime(),
          items: [ev],
        });
      }
    }

    return Array.from(groupsMap.values()).sort((a, b) => a.sortTs - b.sortTs);
  }, [currentEvents]);

  const visibleAgendaGroups = useMemo(() => {
    if (selectedAgendaDate === 'all') return agendaDateGroups;
    const match = agendaDateGroups.filter((g) => g.key === selectedAgendaDate);
    return match.length > 0 ? match : agendaDateGroups;
  }, [agendaDateGroups, selectedAgendaDate]);

  const partnerLogos: LogoNodeItem[] = useMemo(
    () =>
      PARTNER_ORGANIZATIONS.map((partner) => ({
        title: partner.name,
        ariaLabel: `${partner.name} — ${partner.role}`,
        hoverColor: '#C01E30',
        node: (
          <div className="border-l border-[var(--border-hairline)] py-1 pl-4 pr-2 text-left sm:py-1.5 sm:pl-6">
            <p className="font-display whitespace-nowrap text-sm font-semibold tracking-[-0.015em] text-[var(--color-2-mood)] sm:text-base">
              {partner.name}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-xs text-[var(--ink-muted)] sm:mt-1">{partner.role}</p>
          </div>
        ),
      })),
    []
  );

  const reachPathways = useMemo(
    () => [
      {
        id: 'founders',
        tag: 'Founders',
        shortTab: 'Founders',
        title: 'Student Founders',
        body: 'Connect for AIIH venture incubation, fablab hours, or DPIIT and NIDHI-EIR grant guidance.',
        action: 'Submit startup brief',
        href: '/contact',
      },
      {
        id: 'partners',
        tag: 'Partners',
        shortTab: 'Partners',
        title: 'Corporate Sponsors & VCs',
        body: 'Partner with E-Summit, judge PitchBiz Investment Arena, or sponsor Kriyeta hackathon tracks.',
        action: 'Request partnership deck',
        href: '/contact',
      },
      {
        id: 'recruitment',
        tag: 'Recruitment',
        shortTab: 'Join EDC',
        title: 'Student Team Applicants',
        body: 'Join one of the operational domains powering Acropolis Indore campus events.',
        action: 'Apply to join EDC',
        href: '/account/apply',
      },
    ],
    []
  );

  const galleryItems = useMemo(
    () =>
      initiativesList.slice(0, 6).map((item: any) => ({
        image: item.image,
        label: item.title,
        subtitle: item.cadence,
        code: item.code,
        summary: item.summary,
        link: item.link || (events.some(event => event.slug === item.linkedSlug) ? `/events/${item.linkedSlug}` : undefined),
        alt: `${item.title} — EDC Acropolis`,
      })),
    [initiativesList, events]
  );

  const featuredMobileInitiative = galleryItems[mobileFeaturedInitIndex] ?? galleryItems[0];
  const additionalMobileInitiatives = galleryItems.filter((_, idx) => idx !== mobileFeaturedInitIndex);
  const safeSpeakerIndex = speakersList.length > 0 ? ((mobileSpeakerIndex % speakersList.length) + speakersList.length) % speakersList.length : 0;
  const activeMobileSpeaker = speakersList[safeSpeakerIndex];

  const investorSlides: Slide[] = useMemo(
    () =>
      investorsList.map((inv) => ({
        image: {
          src: inv.image || '',
          alt: `${inv.name} — ${inv.designation}`,
        },
        title: `${inv.name}\n${inv.organization} · ${inv.designation}`,
      })),
    [investorsList]
  );

  return (
    <div className="w-full relative z-10 bg-[var(--color-1-mood)]">

      {/* ── Flagship E-Summit Conclave Section ── */}
      {visibility.summit !== false && (
      <section id="summit" className="border-b border-[var(--border-hairline)] bg-[var(--surface)]">
        <div className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-16 lg:py-20">
          {/* Mobile Editorial Layout */}
          <div className="sm:hidden space-y-5">
            <div className="space-y-1.5">
              <p className="m-0 text-xs font-medium text-[var(--ink-muted)]">
                Acropolis Indore · Flagship Conclave
              </p>
              <h2 className="m-0 font-display text-[2.2rem] font-bold leading-[1.02] tracking-[-0.03em] text-[var(--color-2-mood)]">
                {summitConfig.title || 'E-Summit'}
              </h2>
              <p className="m-0 font-display text-base font-normal text-[var(--ink-secondary)]">
                {summitConfig.subtitle || 'Annual Entrepreneurship Conclave'}
              </p>
            </div>

            <p className="m-0 max-w-[46ch] text-[15px] leading-[1.6] text-[var(--ink-secondary)]">
              {summitConfig.summary ||
                'Our annual campus conclave bringing founders, keynote speakers, angel investors, and student builders together at Acropolis Group of Institutions, Indore.'}
            </p>

            <dl className="m-0 grid grid-cols-2 gap-4 border-y border-[var(--border-hairline)] py-3.5">
              <div>
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Schedule</dt>
                <dd className="m-0 mt-1 text-[13px] font-semibold leading-snug text-[#C01E30] dark:text-[#E67C87]">
                  {summitConfig.datesText || 'Dates to be announced'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--ink-muted)]">Venue</dt>
                <dd className="m-0 mt-1 text-[13px] font-medium leading-snug text-[var(--color-2-mood)]">
                  {summitConfig.venue || 'Acropolis Main Auditorium, Indore'}
                </dd>
              </div>
            </dl>

            <Link
              href={fokusEvent ? `/events/${fokusEvent.slug}` : '/events'}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#C01E30] px-5 text-sm font-semibold text-white hover:bg-[#9E1625] transition-colors"
            >
              <span>View conclave details</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>

          {/* Tablet & Desktop Layout (Untouched) */}
          <div className="hidden sm:grid grid-cols-1 items-start gap-4 sm:gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0">
                  <span className="font-display block text-[clamp(1.85rem,4.2vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-[var(--color-2-mood)]">
                    {summitConfig.title || 'E-Summit'}
                  </span>
                  <span className="mt-1.5 block font-display text-base font-normal text-[var(--ink-secondary)] sm:mt-2.5 sm:text-xl">
                    {summitConfig.subtitle || 'Annual Entrepreneurship Conclave'}
                  </span>
                </h2>
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  EDC Acropolis · Indore
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-3.5 sm:mt-8 sm:gap-6 sm:pt-5">
                <div>
                  <dt className="text-xs font-medium text-[var(--ink-muted)]">Schedule</dt>
                  <dd className="mt-0.5 text-[13px] font-medium text-[#C01E30] dark:text-[#E67C87] sm:mt-1 sm:text-[15px]">
                    {summitConfig.datesText || 'Dates to be announced'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[var(--ink-muted)]">Venue</dt>
                  <dd className="mt-0.5 text-[13px] font-medium text-[var(--color-2-mood)] sm:mt-1 sm:text-[15px]">
                    {summitConfig.venue || 'Acropolis Main Auditorium, Indore'}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-col justify-between lg:col-span-6 lg:border-l lg:border-[var(--border-hairline)] lg:pl-10 xl:pl-12">
              <p className="max-w-[52ch] text-sm leading-[1.6] text-[var(--ink-secondary)] sm:text-[1.0625rem] sm:leading-[1.7]">
                {summitConfig.summary ||
                  'Our annual campus conclave bringing founders, keynote speakers, angel investors, and student builders together at Acropolis Group of Institutions, Indore.'}
              </p>
              {fokusEvent && (
                <div className="mt-4 flex flex-wrap items-center gap-4 sm:mt-8">
                  <Link
                    href={`/events/${fokusEvent.slug}`}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#C01E30] px-4 text-sm font-medium text-white hover:bg-[#9E1625] transition-colors sm:w-auto"
                  >
                    <span>View conclave details</span>
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {visibility.metrics !== false && (
      <section id="metrics" className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-8 sm:gap-4 sm:pb-6 md:flex-row md:items-end">
          <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
            {content.sectionHeaders?.metrics?.title || 'Numbers We Hit'}
          </h2>
          <p className="max-w-[44ch] text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px] m-0">
            {content.sectionHeaders?.metrics?.subtitle || 'Outcomes across Acropolis Indore cohorts, AIIH Foundation programs, and campus summits.'}
          </p>
        </div>

        {/* Mobile Balanced 2×2 Architectural Grid */}
        <div className="sm:hidden">
          <div className="grid grid-cols-2 gap-3">
            {metricsList.slice(0, 4).map((metric: any, index: number) => (
              <div
                key={metric.label || index}
                className={`flex min-h-[126px] flex-col justify-between rounded-lg border p-4 ${
                  index === 0
                    ? 'border-[#C01E30]/35 bg-[var(--surface-subtle)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface)]'
                }`}
              >
                <p
                  className={`m-0 whitespace-nowrap font-display text-[1.65rem] font-bold leading-none tabular-nums ${
                    index === 0 ? 'text-[#C01E30] dark:text-[#E67C87]' : 'text-[var(--color-2-mood)]'
                  }`}
                >
                  {metric.value}
                </p>
                <div className="mt-3">
                  <p className="m-0 text-[13px] font-semibold leading-snug text-[var(--color-2-mood)]">
                    {metric.label}
                  </p>
                  {metric.detail && (
                    <p className="mt-1 mb-0 text-xs leading-[1.45] text-[var(--ink-muted)]">
                      {metric.detail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {metricsList.length > 4 && (
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-3">
              {metricsList.slice(4).map((metric: any, index: number) => (
                <div key={metric.label || index} className="py-1">
                  <p className="m-0 font-display text-lg font-semibold leading-tight text-[var(--color-2-mood)] tabular-nums">
                    {metric.value}
                  </p>
                  <p className="mt-0.5 mb-0 text-xs font-medium text-[var(--ink-secondary)]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tablet & Desktop editorial matrix (Untouched) */}
        <div className="hidden sm:block rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="flex flex-col justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-6 py-8 sm:px-8 sm:py-10 lg:col-span-6 lg:border-b-0 lg:border-r lg:px-10 lg:py-12">
              <div className="mt-2 sm:mt-4"><p className="whitespace-nowrap text-[clamp(2.85rem,4.8vw,4.25rem)] font-semibold leading-[1] text-[#C01E30] dark:text-[#E67C87] tabular-nums mb-0"><RollingStat value={metricsList[0]?.value || '2 Lakh+'} editorial replayOnHover={false} /></p><p className="mt-4 mb-0 text-lg font-medium tracking-[-0.01em] text-[var(--color-2-mood)] sm:mt-5 sm:text-xl">{metricsList[0]?.label}</p><p className="mt-2 mb-0 max-w-[38ch] text-sm leading-[1.6] text-[var(--ink-secondary)] sm:text-[15px]">{metricsList[0]?.detail}</p></div>
            </div>
            <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:col-span-6 lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
              {metricsList.slice(1, 3).map((metric: any, index: number) => <div key={metric.label || index} className="flex flex-col justify-center px-6 py-7 sm:px-7 sm:py-8 lg:px-10 lg:py-9 hover:bg-[var(--surface-subtle)] transition-colors"><p className="mb-0 whitespace-nowrap text-[clamp(2rem,3vw,2.75rem)] font-semibold leading-[1.04] text-[var(--color-2-mood)] tabular-nums"><RollingStat value={metric.value} editorial replayOnHover={false} delay={0.08 + index * 0.06} /></p><p className="mt-2.5 mb-0 text-base font-medium text-[var(--color-2-mood)]">{metric.label}</p><p className="mt-1.5 mb-0 max-w-[44ch] text-sm leading-[1.58] text-[var(--ink-secondary)]">{metric.detail}</p></div>)}
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {metricsList.slice(3).map((metric: any, index: number) => <div key={metric.label || index} className="flex flex-col justify-between px-6 py-7 sm:px-6 sm:py-8 lg:px-8 hover:bg-[var(--surface-subtle)] transition-colors"><div><p className="mb-0 whitespace-nowrap text-[clamp(1.65rem,2.2vw,2.1rem)] font-semibold leading-[1.08] text-[var(--color-2-mood)] tabular-nums"><RollingStat value={metric.value} editorial replayOnHover={false} delay={0.18 + index * 0.05} /></p><p className="mt-2.5 mb-0 text-sm font-medium text-[var(--color-2-mood)] sm:text-[15px]">{metric.label}</p></div><p className="mt-2 mb-0 max-w-[34ch] text-xs leading-[1.6] text-[var(--ink-muted)] sm:text-[13px]">{metric.detail}</p></div>)}
          </div>
        </div>
      </section>
      )}

      {visibility.initiatives !== false && (
      <section id="initiatives" className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:pb-20 sm:pt-0 lg:pb-24 border-t border-[var(--border-hairline)] sm:border-t-0">
        <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
          <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
            {content.sectionHeaders?.initiatives?.title || 'Our Initiatives'}
          </h2>
          <Link href="/events" className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 self-start whitespace-nowrap text-sm font-medium text-[var(--color-2-mood)] transition-colors hover:text-[#C01E30] sm:self-auto">
            {content.sectionHeaders?.initiatives?.calendarLinkText || 'View event calendar'} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>

        {/* Mobile Featured Card + Horizontal Swipe Initiatives */}
        <div className="sm:hidden space-y-5">
          {featuredMobileInitiative && (
            <article className="space-y-3.5">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#111316]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredMobileInitiative.image}
                  alt={featuredMobileInitiative.alt}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0b0c0f]/92 via-[#0b0c0f]/35 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 text-left">
                  <p className="m-0 text-xs font-semibold text-[#F28B95]">
                    {featuredMobileInitiative.code} · {featuredMobileInitiative.subtitle}
                  </p>
                  <h3 className="mt-1 mb-0 font-display text-xl font-semibold leading-tight text-white">
                    {featuredMobileInitiative.label}
                  </h3>
                </div>
              </div>

              {featuredMobileInitiative.summary && (
                <p className="m-0 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {featuredMobileInitiative.summary}
                </p>
              )}

              <Link
                href={featuredMobileInitiative.link || '/events'}
                className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors"
              >
                <span>Inspect program</span>
                <ArrowUpRight className="h-4 w-4 text-[#C01E30]" strokeWidth={1.75} />
              </Link>
            </article>
          )}

          {additionalMobileInitiatives.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
                <span>More programs</span>
                <span>Swipe to explore</span>
              </div>
              <div className="-mx-5 flex gap-3 overflow-x-auto snap-x snap-mandatory px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {galleryItems
                  .map((item, idx) => ({ item, idx }))
                  .filter(({ idx }) => idx !== mobileFeaturedInitIndex)
                  .map(({ item, idx }) => (
                    <div
                      key={item.code || idx}
                      className="w-[74vw] max-w-[276px] shrink-0 snap-start space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => setMobileFeaturedInitIndex(idx)}
                        className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[#111316] p-0 text-left transition-colors"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.alt}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#0b0c0f]/95 via-[#0b0c0f]/45 to-transparent"
                        />
                        <span className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </span>
                        <div className="absolute inset-x-0 bottom-0 p-3">
                          <p className="m-0 text-xs font-medium text-white/80">
                            {item.subtitle}
                          </p>
                          <p className="mt-0.5 mb-0 font-display text-sm font-semibold leading-snug text-white line-clamp-2">
                            {item.label}
                          </p>
                        </div>
                      </button>
                      <Link
                        href={item.link || '/events'}
                        className="inline-flex min-h-[44px] w-full items-center justify-between px-1 text-xs font-semibold text-[#C01E30] dark:text-[#E67C87]"
                      >
                        <span>Open program</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Tablet & Desktop Accordion Gallery (Untouched) */}
        <div className="hidden sm:block">
          <AccordionGallery items={galleryItems} defaultIndex={0} orientation="horizontal" accentColor="#C01E30" overlayColor="#101011" height={viewport === 'tablet' ? 390 : 440} gap={10} radius={8} expandRatio={0.52} parallax={0.3} trigger="hover" grayscale inactiveGrayscale={0.32} inactiveDim={0.28} onActiveChange={setActiveInitiativeIndex} />
          {activeInitiative && <div aria-live="polite" className="mt-4 grid grid-cols-1 items-start gap-3 border-y border-[var(--border-hairline)] py-4 sm:mt-7 sm:gap-5 sm:py-7 lg:grid-cols-12 lg:items-center lg:gap-8"><div className="lg:col-span-9"><div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-[#C01E30] dark:text-[#E67C87]">{activeInitiative.code}</span><span aria-hidden="true" className="text-[var(--border-strong)]">/</span><span className="text-xs font-medium text-[var(--ink-muted)]">{activeInitiative.cadence}</span></div><h3 className="font-display mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[var(--color-2-mood)] sm:mt-2 sm:text-2xl">{activeInitiative.title}</h3><p className="mt-1.5 max-w-[64ch] text-xs leading-[1.55] text-[var(--ink-secondary)] sm:mt-2 sm:text-[15px] sm:leading-[1.65]">{activeInitiative.summary}</p></div><div className="flex lg:col-span-3 lg:justify-end">{galleryItems[activeInitiativeIndex]?.link && <Link href={galleryItems[activeInitiativeIndex].link!} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors sm:px-4 sm:text-sm">Inspect program <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}</div></div>}
        </div>
      </section>
      )}

      {/* ── Featured Content: Keynote Speakers Archive ── */}
      {visibility.speakers !== false && (
      <section id="speakers" className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-20 lg:py-24 border-t border-[var(--border-hairline)] sm:border-t-0">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3 border-b border-[var(--border-hairline)] pb-4 sm:mb-8 sm:pb-6">
          <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
            {content.sectionHeaders?.speakers?.title || 'Guests We Hosted'}
          </h2>
          <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
            {content.sectionHeaders?.speakers?.badge || `${speakersList.length} speakers`}
          </span>
        </div>

        {/* Mobile Editorial Split Feature & Portrait Strip */}
        <div className="sm:hidden space-y-4">
          {activeMobileSpeaker && (
            <div className="grid grid-cols-[116px_minmax(0,1fr)] items-start gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#141519]">
                {activeMobileSpeaker.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeMobileSpeaker.image}
                    alt={activeMobileSpeaker.alt || activeMobileSpeaker.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-white/60">
                    {getInitials(activeMobileSpeaker.name)}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                {activeMobileSpeaker.edition && (
                  <p className="m-0 text-xs font-semibold text-[#C01E30] dark:text-[#E67C87]">
                    {activeMobileSpeaker.edition}
                  </p>
                )}
                <h3 className="m-0 font-display text-xl font-semibold leading-tight text-[var(--color-2-mood)]">
                  {activeMobileSpeaker.name}
                </h3>
                <p className="m-0 text-sm font-medium leading-snug text-[var(--ink-secondary)] max-w-[34ch]">
                  {activeMobileSpeaker.designation}
                </p>
                {activeMobileSpeaker.organization && (
                  <p className="m-0 text-xs leading-snug text-[var(--ink-muted)]">
                    {activeMobileSpeaker.organization}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {safeSpeakerIndex + 1} of {speakersList.length} speakers
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous speaker"
                onClick={() => setMobileSpeakerIndex((i) => i - 1)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--color-2-mood)] p-0"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="Next speaker"
                onClick={() => setMobileSpeakerIndex((i) => i + 1)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--color-2-mood)] p-0"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="-mx-5 flex gap-2.5 overflow-x-auto snap-x snap-mandatory px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {speakersList.map((sp, idx) => {
              const selected = idx === safeSpeakerIndex;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setMobileSpeakerIndex(idx)}
                  className={`flex flex-col items-stretch gap-1 w-[72px] shrink-0 snap-start rounded-lg p-0 text-left bg-transparent border-0 transition-opacity ${
                    selected ? 'opacity-100' : 'opacity-65'
                  }`}
                >
                  <span
                    className={`block aspect-[3/4] w-full overflow-hidden rounded-md bg-[#141519] border-2 ${
                      selected ? 'border-[#C01E30]' : 'border-transparent'
                    }`}
                  >
                    {sp.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sp.image}
                        alt={sp.name}
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-xs font-bold text-white">
                        {getInitials(sp.name)}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block truncate text-xs font-medium text-[var(--color-2-mood)]">
                    {sp.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tablet & Desktop Coverflow (Untouched) */}
        <div className="hidden sm:block">
          <GuestCoverflow guests={speakersList} />
        </div>
      </section>
      )}

      {/* ── Separate Dedicated Angel Investors & VCs Section ── */}
      {visibility.investors !== false && (
      <section id="investors" className="mx-auto max-w-[1200px] px-5 py-9 border-t border-[var(--border-hairline)] sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3 border-b border-[var(--border-hairline)] pb-4 sm:mb-8 sm:pb-6">
          <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
            {content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'}
          </h2>
          <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
            {content.sectionHeaders?.investors?.badge || `${investorsList.length} partners`}
          </span>
        </div>

        {/* Mobile Editorial Horizontal Venture Partner Track */}
        <div className="sm:hidden -mx-5 flex gap-3.5 overflow-x-auto snap-x snap-mandatory px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {investorsList.map((inv) => (
            <article key={inv.id} className="w-[68vw] max-w-[254px] shrink-0 snap-start space-y-2.5">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#141519]">
                {inv.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={inv.image}
                    alt={`${inv.name} — ${inv.designation}`}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-white/60">
                    {getInitials(inv.name)}
                  </div>
                )}
              </div>
              <div className="space-y-0.5">
                <h3 className="m-0 font-display text-base font-semibold leading-snug text-[var(--color-2-mood)]">
                  {inv.name}
                </h3>
                <p className="m-0 text-xs font-semibold text-[#C01E30] dark:text-[#E67C87]">
                  {inv.organization}
                </p>
                <p className="m-0 text-xs leading-snug text-[var(--ink-secondary)]">
                  {inv.designation}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Tablet & Desktop 3D Slideshow (Untouched) */}
        <div className="hidden sm:flex w-full sm:h-[540px] md:h-[580px] relative items-center justify-center">
          <Smooth3DSlideshow
            slides={investorSlides}
            cardWidth={viewport === 'tablet' ? 360 : 420}
            cardHeight={viewport === 'tablet' ? 440 : 490}
            radius={4}
            tilt={12}
            sideTilt={7}
            gap={7}
            opacity={65}
            showTitle={true}
            titleColor="#ffffff"
          />
        </div>
      </section>
      )}

      {visibility.partners !== false && (
      <section className="mb-4 border-y border-[var(--border-hairline)] bg-[var(--surface)] sm:mb-16">
        <div className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-16 lg:py-20">
          <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-3 sm:pb-6"><h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">Organisations That Back Us</h2>{!reducedMotion && <p className="hidden sm:block m-0 text-xs text-[var(--ink-muted)]">Drag or swipe · <button type="button" className="px-1.5 py-0.5 underline" aria-pressed={partnersPaused} onClick={() => setPartnersPaused(value => !value)}>{partnersPaused ? 'Resume motion' : 'Pause motion'}</button></p>}</div>

          {/* Mobile Horizontally Scrollable Architectural Logo Showcase (No heavy card borders) */}
          <div className="sm:hidden">
            <div className="-mx-5 flex items-center gap-6 overflow-x-auto snap-x snap-mandatory px-5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="region" aria-label="Institutional and investor partner organizations">
              {PARTNER_ORGANIZATIONS.map((partner) => (
                <div
                  key={partner.name}
                  className="flex shrink-0 snap-start items-center gap-3.5 pr-6 border-r border-[var(--border-hairline)] last:border-r-0"
                >
                  <div
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] font-display text-sm font-bold tracking-tight text-[#C01E30] dark:text-[#E67C87]"
                  >
                    {getPartnerMonogram(partner.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="m-0 whitespace-nowrap font-display text-[15px] font-semibold leading-tight text-[var(--color-2-mood)]">
                      {partner.name}
                    </p>
                    <p className="mt-0.5 mb-0 whitespace-nowrap text-xs text-[var(--ink-muted)]">
                      {partner.role}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tablet & Desktop Partner Display (Untouched) */}
          <div className="hidden sm:block">
            {reducedMotion || partnersPaused ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-6 lg:grid-cols-3">{PARTNER_ORGANIZATIONS.map((partner) => <div key={partner.name} className="border-l border-[var(--border-hairline)] py-1 pl-3 sm:pl-5"><p className="font-display text-sm font-medium tracking-[-0.015em] text-[var(--color-2-mood)] sm:text-base">{partner.name}</p><p className="mt-0.5 text-xs text-[var(--ink-secondary)] sm:mt-1">{partner.role}</p></div>)}</div> : <LogoLoop logos={partnerLogos} speed={30} gap={44} logoHeight={56} hoverSpeed={0} fadeOut fadeOutWidth={0.1} scaleOnHover={false} draggable ariaLabel="Institutional and investor partner organizations" />}
          </div>
        </div>
      </section>
      )}

      {currentEvents.length > 0 && <section className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:pb-20 sm:pt-0">
        <div className="mb-5 flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4 sm:mb-6 sm:pb-4"><h2 className="font-display m-0 text-[1.65rem] sm:text-3xl font-semibold text-[var(--color-2-mood)]">Events &amp; Registration</h2><Link href="/events" className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--color-2-mood)] hover:text-[#C01E30]">All events <ArrowRight className="h-4 w-4" strokeWidth={1.5} /></Link></div>

        {/* Mobile-First Event Agenda with Horizontal Date Selector & Stacked Cards */}
        <div className="sm:hidden space-y-5">
          {agendaDateGroups.length > 0 && (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Filter upcoming events by date">
              <button
                type="button"
                role="tab"
                aria-selected={selectedAgendaDate === 'all'}
                onClick={() => setSelectedAgendaDate('all')}
                className={`flex min-h-[52px] min-w-[74px] shrink-0 flex-col items-center justify-center rounded-lg border px-3 py-2 text-center transition-colors ${
                  selectedAgendaDate === 'all'
                    ? 'border-[#C01E30] bg-[#C01E30] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--color-2-mood)]'
                }`}
              >
                <span className="text-xs font-semibold leading-none">All</span>
                <span className={`mt-1 text-xs leading-none tabular-nums ${selectedAgendaDate === 'all' ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
                  {currentEvents.length} live
                </span>
              </button>

              {agendaDateGroups.map((group) => {
                const active = selectedAgendaDate === group.key;
                return (
                  <button
                    key={group.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedAgendaDate(group.key)}
                    className={`flex min-h-[52px] min-w-[76px] shrink-0 flex-col items-center justify-center rounded-lg border px-3 py-1.5 text-center transition-colors ${
                      active
                        ? 'border-[#C01E30] bg-[#C01E30] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--color-2-mood)]'
                    }`}
                  >
                    <span className={`text-xs font-medium leading-none ${active ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
                      {group.weekday}
                    </span>
                    <span className="mt-1 text-sm font-bold leading-none tabular-nums whitespace-nowrap">
                      {group.monthShort ? `${group.dayNum} ${group.monthShort}` : group.dayNum}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-6">
            {visibleAgendaGroups.map((group) => (
              <div key={group.key} className="space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                  <h3 className="m-0 font-display text-sm font-semibold text-[var(--color-2-mood)]">
                    {group.fullLabel}
                  </h3>
                  <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'event' : 'events'}
                  </span>
                </div>

                <div className="space-y-3">
                  {group.items.map((event) => {
                    const availability = eventAvailability(event);
                    const startTime = formatEventTime(event.starts_at);
                    return (
                      <article
                        key={event.id}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize text-[#C01E30] dark:text-[#E67C87]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#C01E30]" aria-hidden="true" />
                            {availability.lifecycle === 'ongoing'
                              ? 'Live Now'
                              : availability.open
                                ? 'Registration Open'
                                : availability.lifecycle}
                          </span>
                          <span className="text-xs font-semibold text-[var(--color-2-mood)] tabular-nums">
                            {event.is_paid && event.fee_amount ? `₹${event.fee_amount}` : 'Free Pass'}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="m-0 font-display text-lg font-semibold leading-snug text-[var(--color-2-mood)]">
                            {event.title}
                          </h4>
                          {event.summary && (
                            <p className="m-0 text-sm leading-relaxed text-[var(--ink-secondary)]">
                              {event.summary}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-muted)]">
                          {startTime && (
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[#C01E30]" strokeWidth={1.75} />
                              {startTime} IST
                            </span>
                          )}
                          {event.venue && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#C01E30]" strokeWidth={1.75} />
                              {event.venue}
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/events/${event.slug}`}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C01E30] px-4 text-sm font-semibold text-white hover:bg-[#9E1625] transition-colors"
                        >
                          <span>{availability.open ? 'Register & View Details' : 'View Event Details'}</span>
                          <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <Link
            href="/events"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors"
          >
            <Calendar className="h-4 w-4 text-[#C01E30]" strokeWidth={1.75} />
            <span>Open Full Event Calendar</span>
          </Link>
        </div>

        {/* Tablet & Desktop 3-Column Grid (Untouched) */}
        <div className="hidden sm:flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:pb-0 lg:grid-cols-3">{currentEvents.map((event) => <article key={event.id} className="flex w-[80vw] max-w-[300px] shrink-0 snap-start flex-col border-t border-[var(--border-strong)] bg-[var(--surface)] p-4 md:w-auto md:max-w-none md:shrink md:p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold capitalize text-[#C01E30]">{eventAvailability(event).lifecycle}</span><span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">{event.is_paid && event.fee_amount ? `₹${event.fee_amount}` : 'Free'}</span></div><h3 className="font-display mt-3 text-lg font-semibold text-[var(--color-2-mood)] sm:mt-4 sm:text-xl">{event.title}</h3>{event.summary && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)] sm:mt-2 sm:line-clamp-none sm:text-sm">{event.summary}</p>}<p className="mt-3 text-xs font-medium text-[var(--ink-muted)] sm:mt-4">{formatEventDate(event.starts_at)}{event.venue ? ` · ${event.venue}` : ''}</p><Link href={`/events/${event.slug}`} className="mt-3.5 inline-flex items-center gap-2 self-start text-xs font-medium text-[#C01E30] hover:underline sm:mt-5 sm:text-sm">View event details <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.5} /></Link></article>)}</div>
      </section>}

      {visibility.reachOut !== false && (
      <section className="mx-auto max-w-[1200px] px-5 pb-8 pt-2 sm:px-6 sm:pb-8 sm:pt-0">
        <div className="studio-card p-5 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4 sm:pb-6">
            <h2 className="font-display m-0 text-[1.65rem] sm:text-3xl font-semibold text-[var(--color-2-mood)]">Reach Out to Us</h2>
            <div className="flex flex-wrap items-center gap-2">
              <a href="https://instagram.com/edc_acropolis" target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] sm:gap-2 sm:py-2 sm:text-sm">
                <Camera className="h-4 w-4" strokeWidth={1.5} />@edc_acropolis<ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </a>
              <a href="https://www.linkedin.com/company/edc-acropolis" target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] sm:gap-2 sm:py-2 sm:text-sm">
                LinkedIn<ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </a>
            </div>
          </div>

          {/* Mobile Editorial Stacked Pathways (No cramped tabs or hidden pathways) */}
          <div className="divide-y divide-[var(--border-hairline)] sm:hidden">
            {reachPathways.map((item) => (
              <div key={item.id} className="space-y-2.5 py-4 first:pt-4 last:pb-2">
                <div>
                  <p className="m-0 text-xs font-semibold text-[#C01E30] dark:text-[#E67C87]">{item.tag}</p>
                  <h3 className="font-display mt-1 mb-0 text-base font-semibold text-[var(--color-2-mood)]">{item.title}</h3>
                  <p className="mt-1 mb-0 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.body}</p>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors"
                >
                  <span>{item.action}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>
            ))}
          </div>

          {/* Tablet & Desktop 3-column layout (Untouched) */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-6 pt-6">
            {reachPathways.map((item, index) => <div key={item.id} className={`flex flex-col justify-between space-y-3 ${index > 0 ? 'border-l border-[var(--border-hairline)] pl-6' : ''}`}><div><p className="m-0 text-xs font-medium text-[#C01E30] dark:text-[#E67C87]">{item.tag}</p><h3 className="font-display mt-1.5 text-base font-medium text-[var(--color-2-mood)]">{item.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.body}</p></div><Link href={item.href} className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors">{item.action}<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link></div>)}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-hairline)] pt-4 text-xs font-medium text-[var(--ink-muted)] sm:mt-8 sm:gap-x-5 sm:gap-y-2 sm:pt-5"><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#C01E30]" strokeWidth={1.5} />Acropolis Group of Institutions, Manglia Square, Indore</span><span className="inline-flex items-center gap-1.5"><Handshake className="h-3.5 w-3.5 shrink-0 text-[#C01E30]" strokeWidth={1.5} />Backed by AIIH Foundation</span></div>
        </div>
      </section>
      )}
    </div>
  );
}
