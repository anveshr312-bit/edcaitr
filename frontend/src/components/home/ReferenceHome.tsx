'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Camera, Handshake, MapPin } from 'lucide-react';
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

export default function ReferenceHome({ events }: { events: PublicEvent[] }) {
  const { reducedMotion } = useMotionSystem();
  const [activeInitiativeIndex, setActiveInitiativeIndex] = useState(0);
  const [mobileShowcaseTab, setMobileShowcaseTab] = useState<'initiatives' | 'speakers' | 'investors'>('initiatives');
  const [mobileReachTab, setMobileReachTab] = useState(0);
  const [expandedMetricIndex, setExpandedMetricIndex] = useState<number | null>(null);
  const viewport = useHomeViewport();
  const isMobile = viewport === 'mobile';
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
            <p className="mt-0.5 whitespace-nowrap text-[11px] text-[var(--ink-muted)] sm:mt-1 sm:text-xs">{partner.role}</p>
          </div>
        ),
      })),
    []
  );

  const reachPathways = useMemo(
    () => [
      {
        num: '01',
        tag: 'Founders',
        shortTab: 'Founders',
        title: 'Student Founders',
        body: 'Connect for AIIH venture incubation, fablab hours, or DPIIT and NIDHI-EIR grant guidance.',
        action: 'Submit startup brief',
        href: '/contact',
      },
      {
        num: '02',
        tag: 'Partners',
        shortTab: 'Partners',
        title: 'Corporate Sponsors & VCs',
        body: 'Partner with E-Summit, judge PitchBiz Investment Arena, or sponsor Kriyeta hackathon tracks.',
        action: 'Request partnership deck',
        href: '/contact',
      },
      {
        num: '03',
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

  const showcaseTabs = useMemo(
    () =>
      [
        visibility.initiatives !== false ? { id: 'initiatives' as const, label: 'Programs' } : null,
        visibility.speakers !== false ? { id: 'speakers' as const, label: 'Speakers' } : null,
        visibility.investors !== false ? { id: 'investors' as const, label: 'Investors' } : null,
      ].filter(Boolean) as { id: 'initiatives' | 'speakers' | 'investors'; label: string }[],
    [visibility.initiatives, visibility.speakers, visibility.investors]
  );

  const activeMobileShowcase = showcaseTabs.some((t) => t.id === mobileShowcaseTab)
    ? mobileShowcaseTab
    : showcaseTabs[0]?.id;

  const galleryItems = useMemo(
    () =>
      initiativesList.slice(0, 6).map((item: any) => ({
        image: item.image,
        label: item.title,
        subtitle: item.cadence,
        code: item.code,
        link: item.link || (events.some(event => event.slug === item.linkedSlug) ? `/events/${item.linkedSlug}` : undefined),
        alt: `${item.title} — EDC AITR`,
      })),
    [initiativesList, events]
  );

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
    <div className="w-full">

      {/* ── Flagship E-Summit Conclave Section ── */}
      {visibility.summit !== false && (
      <section id="summit" className="border-b border-[var(--border-hairline)] bg-[var(--surface)]">
        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-16 lg:py-20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3 sm:gap-3 sm:pb-4">
            <p className="font-mono-data text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:text-xs">
              {summitConfig.badge || 'Annual flagship conclave'}
            </p>
            <p className="font-mono-data text-[11px] text-[var(--ink-muted)] sm:text-xs">EDC AITR · Acropolis Indore</p>
          </div>
          <div className="grid grid-cols-1 items-start gap-4 pt-4 sm:gap-8 sm:pt-9 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <h2 className="m-0">
                <span className="font-display block text-[clamp(1.85rem,4.2vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-[var(--color-2-mood)]">
                  {summitConfig.title || 'E-Summit'}
                </span>
                <span className="mt-1.5 block font-display text-base font-normal text-[var(--ink-secondary)] sm:mt-2.5 sm:text-xl">
                  {summitConfig.subtitle || 'Annual Entrepreneurship Conclave'}
                </span>
              </h2>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-3.5 sm:mt-8 sm:gap-6 sm:pt-5">
                <div>
                  <dt className="font-mono-data text-[11px] text-[var(--ink-muted)] sm:text-xs">Schedule</dt>
                  <dd className="mt-0.5 text-[13px] font-medium text-[#C01E30] dark:text-[#E67C87] sm:mt-1 sm:text-[15px]">
                    {summitConfig.datesText || 'Dates to be announced'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-data text-[11px] text-[var(--ink-muted)] sm:text-xs">Venue</dt>
                  <dd className="mt-0.5 text-[13px] font-medium text-[var(--color-2-mood)] sm:mt-1 sm:text-[15px]">
                    {summitConfig.venue || 'AITR Main Auditorium, Indore'}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-col justify-between lg:col-span-6 lg:border-l lg:border-[var(--border-hairline)] lg:pl-10 xl:pl-12">
              <p className="max-w-[52ch] text-sm leading-[1.6] text-[var(--ink-secondary)] sm:text-[1.0625rem] sm:leading-[1.7]">
                {summitConfig.summary ||
                  'Our annual campus conclave bringing founders, keynote speakers, angel investors, and student builders together at AITR Indore.'}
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
      <section id="metrics" className="mx-auto max-w-[1200px] px-4 py-7 sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5 sm:mb-8 sm:gap-4 sm:pb-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">
              {content.sectionHeaders?.metrics?.eyebrow || 'Ecosystem track record'}
            </p>
            <h2 className="font-display text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.metrics?.title || 'Numbers We Hit'}
            </h2>
          </div>
          <p className="max-w-[44ch] text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
            {content.sectionHeaders?.metrics?.subtitle || 'Outcomes across Acropolis Indore cohorts, AIIH Foundation programs, and campus summits.'}
          </p>
        </div>

        {/* Mobile compact 2-column bento grid */}
        <div className="sm:hidden overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--border-hairline)] grid grid-cols-2 gap-px">
          {metricsList.map((metric: any, index: number) => {
            const isExpanded = expandedMetricIndex === index;
            return (
              <button
                key={metric.label || index}
                type="button"
                onClick={() => setExpandedMetricIndex(isExpanded ? null : index)}
                className={`flex flex-col justify-start gap-1.5 text-left p-3.5 transition-colors ${
                  index === 0 ? 'bg-[var(--surface-subtle)]' : 'bg-[var(--surface)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono-data text-[10px] tabular-nums ${index === 0 ? 'text-[#C01E30] dark:text-[#E67C87]' : 'text-[var(--ink-muted)]'}`}>
                      0{index + 1}
                    </span>
                    <span className="font-mono-data text-[10px] text-[var(--ink-muted)]">{isExpanded ? '−' : '+'}</span>
                  </div>
                  <p className={`mt-1.5 whitespace-nowrap text-xl font-semibold leading-none tabular-nums ${index === 0 ? 'text-[#C01E30] dark:text-[#E67C87]' : 'text-[var(--color-2-mood)]'}`}>
                    <RollingStat value={metric.value} editorial replayOnHover={false} delay={index * 0.04} />
                  </p>
                  <p className="mt-1.5 text-[13px] font-medium leading-tight text-[var(--color-2-mood)]">
                    {metric.label}
                  </p>
                </div>
                {metric.detail && (
                  <p className={`mt-1.5 text-[11px] leading-[1.45] text-[var(--ink-muted)] ${isExpanded ? '' : 'line-clamp-2'}`}>
                    {metric.detail}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Tablet & Desktop editorial matrix (preserved) */}
        <div className="hidden sm:block rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="flex flex-col justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-6 py-8 sm:px-8 sm:py-10 lg:col-span-6 lg:border-b-0 lg:border-r lg:px-10 lg:py-12">
              <div className="flex items-center justify-between gap-3"><span className="font-mono-data text-xs text-[#C01E30] dark:text-[#E67C87] tabular-nums">01</span><span aria-hidden="true" className="h-px max-w-12 flex-1 bg-[var(--border-strong)]" /></div>
              <div className="mt-6 sm:mt-8"><p className="whitespace-nowrap text-[clamp(2.85rem,4.8vw,4.25rem)] font-semibold leading-[1] text-[#C01E30] dark:text-[#E67C87] tabular-nums"><RollingStat value={metricsList[0]?.value || '2 Lakh+'} editorial replayOnHover={false} /></p><p className="mt-4 text-lg font-medium tracking-[-0.01em] text-[var(--color-2-mood)] sm:mt-5 sm:text-xl">{metricsList[0]?.label}</p><p className="mt-2 max-w-[38ch] text-sm leading-[1.6] text-[var(--ink-secondary)] sm:text-[15px]">{metricsList[0]?.detail}</p></div>
            </div>
            <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:col-span-6 lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
              {metricsList.slice(1, 3).map((metric: any, index: number) => <div key={metric.label || index} className="flex flex-col justify-center px-6 py-7 sm:px-7 sm:py-8 lg:px-10 lg:py-9 hover:bg-[var(--surface-subtle)] transition-colors"><span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">0{index + 2}</span><p className="mt-3 whitespace-nowrap text-[clamp(2rem,3vw,2.75rem)] font-semibold leading-[1.04] text-[var(--color-2-mood)] tabular-nums"><RollingStat value={metric.value} editorial replayOnHover={false} delay={0.08 + index * 0.06} /></p><p className="mt-2.5 text-base font-medium text-[var(--color-2-mood)]">{metric.label}</p><p className="mt-1.5 max-w-[44ch] text-sm leading-[1.58] text-[var(--ink-secondary)]">{metric.detail}</p></div>)}
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {metricsList.slice(3).map((metric: any, index: number) => <div key={metric.label || index} className="flex flex-col justify-between px-6 py-7 sm:px-6 sm:py-8 lg:px-8 hover:bg-[var(--surface-subtle)] transition-colors"><div><span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">0{index + 4}</span><p className="mt-3 whitespace-nowrap text-[clamp(1.65rem,2.2vw,2.1rem)] font-semibold leading-[1.08] text-[var(--color-2-mood)] tabular-nums"><RollingStat value={metric.value} editorial replayOnHover={false} delay={0.18 + index * 0.05} /></p><p className="mt-2.5 text-sm font-medium text-[var(--color-2-mood)] sm:text-[15px]">{metric.label}</p></div><p className="mt-2 max-w-[34ch] text-xs leading-[1.6] text-[var(--ink-muted)] sm:text-[13px]">{metric.detail}</p></div>)}
          </div>
        </div>
      </section>
      )}

      {/* Mobile Discovery Switcher (Initiatives | Speakers | Investors) */}
      {isMobile && showcaseTabs.length > 1 && (
        <div className="mx-auto max-w-[1200px] px-4 pt-2 pb-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1" role="tablist" aria-label="Explore EDC highlights">
            {showcaseTabs.map((tab) => {
              const active = activeMobileShowcase === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileShowcaseTab(tab.id)}
                  className={`flex-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#C01E30] text-white shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--color-2-mood)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {visibility.initiatives !== false && (!isMobile || activeMobileShowcase === 'initiatives') && (
      <section id="initiatives" className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:pb-20 sm:pt-0 lg:pb-24">
        <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
          <div>
            <p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">
              {content.sectionHeaders?.initiatives?.eyebrow || 'Year-round programs'}
            </p>
            <h2 className="font-display text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.initiatives?.title || 'Our Initiatives'}
            </h2>
          </div>
          <Link href="/events" className="inline-flex items-center gap-1.5 self-start whitespace-nowrap text-xs font-medium text-[var(--color-2-mood)] transition-colors hover:text-[#C01E30] sm:self-auto sm:text-sm">
            {content.sectionHeaders?.initiatives?.calendarLinkText || 'View event calendar'} <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.5} />
          </Link>
        </div>
        <AccordionGallery items={galleryItems} defaultIndex={0} orientation={isMobile ? 'vertical' : 'horizontal'} accentColor="#C01E30" overlayColor="#101011" height={isMobile ? 340 : viewport === 'tablet' ? 390 : 440} gap={isMobile ? 6 : 10} radius={8} expandRatio={isMobile ? 0.46 : 0.52} parallax={0.3} trigger={isMobile ? 'click' : 'hover'} grayscale inactiveGrayscale={0.32} inactiveDim={0.28} onActiveChange={setActiveInitiativeIndex} />
        {activeInitiative && <div aria-live="polite" className="mt-4 grid grid-cols-1 items-start gap-3 border-y border-[var(--border-hairline)] py-4 sm:mt-7 sm:gap-5 sm:py-7 lg:grid-cols-12 lg:items-center lg:gap-8"><div className="lg:col-span-9"><div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-mono-data font-medium text-[#C01E30] dark:text-[#E67C87] tabular-nums">{String(activeInitiativeIndex + 1).padStart(2, '0')} · {activeInitiative.code}</span><span aria-hidden="true" className="text-[var(--border-strong)]">/</span><span className="font-mono-data text-xs text-[var(--ink-muted)]">{activeInitiative.cadence}</span></div><h3 className="font-display mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[var(--color-2-mood)] sm:mt-2 sm:text-2xl">{activeInitiative.title}</h3><p className="mt-1.5 max-w-[64ch] text-xs leading-[1.55] text-[var(--ink-secondary)] sm:mt-2 sm:text-[15px] sm:leading-[1.65]">{activeInitiative.summary}</p></div><div className="flex lg:col-span-3 lg:justify-end">{galleryItems[activeInitiativeIndex]?.link && <Link href={galleryItems[activeInitiativeIndex].link!} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors sm:px-4 sm:text-sm">Inspect program <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}</div></div>}
      </section>
      )}

      {/* ── Keynote Speakers Archive ── */}
      {visibility.speakers !== false && (!isMobile || activeMobileShowcase === 'speakers') && (
      <section id="speakers" className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5 sm:mb-8 sm:pb-6">
          <div>
            <p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">
              {content.sectionHeaders?.speakers?.eyebrow || 'Keynote speakers archive'}
            </p>
            <h2 className="font-display text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.speakers?.title || 'Guests We Hosted'}
            </h2>
          </div>
          <span className="font-mono-data text-[11px] text-[var(--ink-muted)] tabular-nums sm:text-xs">
            {content.sectionHeaders?.speakers?.badge || `${speakersList.length} keynote speakers`}
          </span>
        </div>
        <GuestCoverflow guests={speakersList} />
      </section>
      )}

      {/* ── Separate Dedicated Angel Investors & VCs Section ── */}
      {visibility.investors !== false && (!isMobile || activeMobileShowcase === 'investors') && (
      <section id="investors" className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:border-t sm:border-[var(--border-hairline)] sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5 sm:mb-8 sm:pb-6">
          <div>
            <p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">
              {content.sectionHeaders?.investors?.eyebrow || 'Venture capital & angel syndicates'}
            </p>
            <h2 className="font-display text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'}
            </h2>
          </div>
          <span className="font-mono-data text-[11px] text-[var(--ink-muted)] tabular-nums sm:text-xs">
            {content.sectionHeaders?.investors?.badge || `${investorsList.length} venture partners`}
          </span>
        </div>

        <div className="w-full h-[350px] sm:h-[540px] md:h-[580px] relative flex items-center justify-center">
          <Smooth3DSlideshow
            slides={investorSlides}
            cardWidth={isMobile ? 248 : viewport === 'tablet' ? 360 : 420}
            cardHeight={isMobile ? 316 : viewport === 'tablet' ? 440 : 490}
            radius={4}
            tilt={12}
            sideTilt={7}
            gap={isMobile ? 5 : 7}
            opacity={65}
            showTitle={true}
            titleColor="#ffffff"
            titleFont={isMobile ? { fontSize: 15, lineHeight: '1.24em' } : undefined}
            titlePosition={isMobile ? { paddingLeft: 14, paddingRight: 14, paddingBottom: 14 } : undefined}
          />
        </div>
      </section>
      )}

      {visibility.partners !== false && (
      <section className="mb-6 border-y border-[var(--border-hairline)] bg-[var(--surface)] sm:mb-16">
        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-16 lg:py-20">
          <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5 sm:mb-8 sm:flex-row sm:items-end sm:gap-3 sm:pb-6"><div><p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">Institutional &amp; investor backing</p><h2 className="font-display text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">Organisations That Back Us</h2></div>{!reducedMotion && <p className="text-[11px] text-[var(--ink-muted)] sm:text-xs">Drag or swipe · <button type="button" className="px-1.5 py-0.5 underline" aria-pressed={partnersPaused} onClick={() => setPartnersPaused(value => !value)}>{partnersPaused ? 'Resume motion' : 'Pause motion'}</button></p>}</div>
          {reducedMotion || partnersPaused ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-6 lg:grid-cols-3">{PARTNER_ORGANIZATIONS.map((partner) => <div key={partner.name} className="border-l border-[var(--border-hairline)] py-1 pl-3 sm:pl-5"><p className="font-display text-sm font-medium tracking-[-0.015em] text-[var(--color-2-mood)] sm:text-base">{partner.name}</p><p className="mt-0.5 text-[11px] text-[var(--ink-secondary)] sm:mt-1 sm:text-xs">{partner.role}</p></div>)}</div> : <LogoLoop logos={partnerLogos} speed={30} gap={isMobile ? 28 : 44} logoHeight={isMobile ? 42 : 56} hoverSpeed={0} fadeOut fadeOutWidth={0.1} scaleOnHover={false} draggable ariaLabel="Institutional and investor partner organizations" />}
        </div>
      </section>
      )}

      {currentEvents.length > 0 && <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6 sm:pb-20">
        <div className="mb-4 flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-3 sm:mb-6 sm:pb-4"><div><p className="font-mono-data mb-1 text-[11px] font-normal text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">Live schedule</p><h2 className="font-display text-xl font-semibold text-[var(--color-2-mood)] sm:text-3xl">Events &amp; Registration</h2></div><Link href="/events" className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--color-2-mood)] hover:text-[#C01E30] sm:text-sm">All events <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.5} /></Link></div>
        <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:pb-0 lg:grid-cols-3">{currentEvents.map((event) => <article key={event.id} className="flex w-[80vw] max-w-[300px] shrink-0 snap-start flex-col border-t border-[var(--border-strong)] bg-[var(--surface)] p-4 md:w-auto md:max-w-none md:shrink md:p-5"><div className="flex items-center justify-between gap-3"><span className="font-mono-data text-xs capitalize text-[#C01E30]">{eventAvailability(event).lifecycle}</span><span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">{event.is_paid && event.fee_amount ? `₹${event.fee_amount}` : 'Free'}</span></div><h3 className="font-display mt-3 text-lg font-semibold text-[var(--color-2-mood)] sm:mt-4 sm:text-xl">{event.title}</h3>{event.summary && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)] sm:mt-2 sm:line-clamp-none sm:text-sm">{event.summary}</p>}<p className="font-mono-data mt-3 text-[11px] text-[var(--ink-muted)] sm:mt-4 sm:text-xs">{formatEventDate(event.starts_at)}{event.venue ? ` · ${event.venue}` : ''}</p><Link href={`/events/${event.slug}`} className="mt-3.5 inline-flex items-center gap-2 self-start text-xs font-medium text-[#C01E30] hover:underline sm:mt-5 sm:text-sm">View event details <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.5} /></Link></article>)}</div>
      </section>}

      {visibility.reachOut !== false && (
      <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6 sm:pb-8">
        <div className="studio-card p-4 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4 sm:pb-6">
            <div>
              <p className="mb-1 font-mono text-[11px] text-[#C01E30] dark:text-[#E67C87] sm:mb-1.5 sm:text-xs">Direct intake</p>
              <h2 className="font-display text-xl font-semibold text-[var(--color-2-mood)] sm:text-3xl">Reach Out to Us</h2>
            </div>
            <a href="https://instagram.com/edc_acropolis" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm">
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.5} />@edc_acropolis<ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={1.5} />
            </a>
          </div>

          {/* Mobile compact pathway tabs */}
          <div className="pt-4 sm:hidden">
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1" role="tablist" aria-label="Reach out pathways">
              {reachPathways.map((item, index) => (
                <button
                  key={item.num}
                  type="button"
                  role="tab"
                  aria-selected={mobileReachTab === index}
                  onClick={() => setMobileReachTab(index)}
                  className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors ${
                    mobileReachTab === index
                      ? 'bg-[#C01E30] text-white'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {item.shortTab}
                </button>
              ))}
            </div>
            {(() => {
              const activeItem = reachPathways[mobileReachTab] ?? reachPathways[0];
              return (
                <div className="mt-3.5 flex flex-col gap-3">
                  <div>
                    <p className="font-mono-data text-[11px] text-[var(--ink-muted)] tabular-nums">{activeItem.num} · {activeItem.tag}</p>
                    <h3 className="font-display mt-1 text-base font-medium text-[var(--color-2-mood)]">{activeItem.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">{activeItem.body}</p>
                  </div>
                  <Link href={activeItem.href} className="inline-flex h-10 w-full items-center justify-between rounded-lg border border-[var(--border-strong)] px-3.5 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors">
                    <span>{activeItem.action}</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              );
            })()}
          </div>

          {/* Tablet & Desktop 3-column layout (preserved) */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-6 pt-6">
            {reachPathways.map((item, index) => <div key={item.num} className={`flex flex-col justify-between space-y-3 ${index > 0 ? 'border-l border-[var(--border-hairline)] pl-6' : ''}`}><div><p className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">{item.num} · {item.tag}</p><h3 className="font-display mt-1.5 text-base font-medium text-[var(--color-2-mood)]">{item.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.body}</p></div><Link href={item.href} className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors">{item.action}<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link></div>)}
          </div>
          <div className="font-mono-data mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-hairline)] pt-3.5 text-[11px] text-[var(--ink-muted)] sm:mt-8 sm:gap-x-5 sm:gap-y-2 sm:pt-5 sm:text-xs"><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#C01E30]" strokeWidth={1.5} />Acropolis Institute of Technology &amp; Research, Manglia Square, Indore</span><span className="inline-flex items-center gap-1.5"><Handshake className="h-3.5 w-3.5 shrink-0 text-[#C01E30]" strokeWidth={1.5} />Backed by AIIH Foundation</span></div>
        </div>
      </section>
      )}
    </div>
  );
}
