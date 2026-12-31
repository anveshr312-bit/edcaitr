'use client';

import { useMemo, useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useMotionSystem } from '../../context/MotionContext';
import { useTheme } from '../../context/ThemeContext';
import { useHomeViewport } from './HomeHeroDrift';
import {
  IMPACT_METRICS,
  INITIATIVES,
  PAST_SPEAKERS,
  PAST_INVESTORS,
  PARTNER_ORGANIZATIONS,
  type Guest,
} from '../../data/seedData';
import type { PublicEvent } from '../../lib/events/events';
import type { Slide } from '../ui/Smooth3DSlideshow';
import defaultSiteContent from '../../data/siteContent.json';
import { fetchSiteContentCached } from '../../lib/clientCache';

import { LogoLoop, type LogoNodeItem } from '../ui/LogoLoop';
import { RollingStat } from '../ui/RollingStat';

const AccordionGallery = dynamic(() => import('../ui/AccordionGallery'), { ssr: false });
const GuestCoverflow = dynamic(
  () => import('../ui/GuestCoverflow').then((m) => m.GuestCoverflow),
  { ssr: false }
);
const Smooth3DSlideshow = dynamic(() => import('../ui/Smooth3DSlideshow'), { ssr: false });
const InteractiveParticles = dynamic(
  () => import('../ui/InteractiveParticles').then((m) => m.InteractiveParticles),
  { ssr: false }
);

function InViewParticlesHost({
  fallbackSrc,
  fallbackAlt,
  children,
}: {
  fallbackSrc: string;
  fallbackAlt: string;
  children: React.ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '250px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className="relative h-[112px] w-full max-w-[330px] sm:h-[188px] sm:max-w-[600px] lg:h-[200px] lg:max-w-[660px]"
    >
      {visible ? (
        children
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fallbackSrc}
          alt={fallbackAlt}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      )}
    </div>
  );
}

const LEGACY_PARTNER_LOGO_MAP: Record<string, string> = {
  '/company logo/aiih logo (2).png': '/partners/aiih-foundation.png',
  '/company logo/tie logo.png': '/partners/tie-mp.png',
  '/company logo/Lead angels.webp': '/partners/lead-angels.webp',
  '/company logo/mp angel logo.jpg': '/partners/mp-angel-network.jpg',
  '/company logo/iiclogo.png': '/partners/iic-moe.png',
  '/company logo/headstart.png': '/partners/headstart.png',
};

function resolvePartnerLogoSrc(src?: string) {
  if (!src) return '';
  return encodeURI(LEGACY_PARTNER_LOGO_MAP[src] ?? src);
}

function getInitials(name: string) {
  const clean = name.replace(/^(Dr\.|Prof\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ED';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export default function ReferenceHome({
  events,
  initialContent,
}: {
  events: PublicEvent[];
  initialContent?: any;
}) {
  const { reducedMotion } = useMotionSystem();
  const { isDark } = useTheme();
  const [mobileSpeakerIndex, setMobileSpeakerIndex] = useState(0);
  const [mobileSpeakerPaused, setMobileSpeakerPaused] = useState(false);
  const [mobileInvestorPaused, setMobileInvestorPaused] = useState(false);
  const mobileInvestorsRef = useRef<HTMLDivElement | null>(null);
  const mobileInvestorIndexRef = useRef(0);
  const viewport = useHomeViewport();
  const [hydrated, setHydrated] = useState(false);
  const [content, setContent] = useState(initialContent || defaultSiteContent);

  useEffect(() => {
    setHydrated(true);
    if (initialContent?.summit) return;
    let active = true;
    void fetchSiteContentCached().then((data) => {
      if (active && data && data.summit) setContent(data);
    });
    return () => { active = false; };
  }, [initialContent]);

  const summitConfig = content.summit || defaultSiteContent.summit;
  const visibility = (content as any).sectionVisibility || defaultSiteContent.sectionVisibility || {};
  const speakersList = (content.speakers || PAST_SPEAKERS) as Guest[];
  const investorsList = (content.investors || PAST_INVESTORS) as Guest[];
  const initiativesList = (content.initiatives || INITIATIVES) as any[];
  const metricsList = (content.metrics || IMPACT_METRICS) as any[];
  const partnersList = ((content as any).partners || PARTNER_ORGANIZATIONS) as Array<{
    name: string;
    role: string;
    focus?: string;
    logo?: string;
  }>;

  const [partnersPaused, setPartnersPaused] = useState(false);

  // Auto-advance mobile Keynote Speakers showcase
  useEffect(() => {
    if (reducedMotion || mobileSpeakerPaused || speakersList.length <= 1) return;
    const id = window.setInterval(() => {
      setMobileSpeakerIndex((prev) => prev + 1);
    }, 2400);
    return () => window.clearInterval(id);
  }, [reducedMotion, mobileSpeakerPaused, speakersList.length]);

  // Auto-advance mobile Angel Investors horizontal track
  useEffect(() => {
    if (reducedMotion || mobileInvestorPaused || investorsList.length <= 1) return;
    const id = window.setInterval(() => {
      const container = mobileInvestorsRef.current;
      if (!container) return;
      const cards = container.children;
      if (!cards || cards.length <= 1) return;
      const nextIdx = (mobileInvestorIndexRef.current + 1) % cards.length;
      mobileInvestorIndexRef.current = nextIdx;
      const target = cards[nextIdx] as HTMLElement;
      container.scrollTo({
        left: nextIdx === 0 ? 0 : target.offsetLeft - 20,
        behavior: 'smooth',
      });
    }, 1900);
    return () => window.clearInterval(id);
  }, [reducedMotion, mobileInvestorPaused, investorsList.length]);

  const partnerLogos: LogoNodeItem[] = useMemo(
    () =>
      partnersList.map((partner) => ({
        title: partner.name,
        ariaLabel: `${partner.name} — ${partner.role}`,
        hoverColor: '#C01E30',
        node: (
          <div className="flex items-center gap-4 border-l border-[var(--border-hairline)] py-1.5 pl-5 pr-3 text-left">
            {partner.logo && (
              <div className="flex h-16 w-40 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white p-2.5 shadow-xs sm:h-20 sm:w-48 sm:p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolvePartnerLogoSrc(partner.logo)}
                  alt={`${partner.name} logo`}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div>
              <p className="font-display whitespace-nowrap text-sm font-semibold tracking-[-0.015em] text-[var(--color-2-mood)] sm:text-base">
                {partner.name}
              </p>
              <p className="mt-0.5 whitespace-nowrap text-xs text-[var(--ink-muted)] sm:mt-1">{partner.role}</p>
            </div>
          </div>
        ),
      })),
    [partnersList]
  );

  const galleryItems = useMemo(
    () =>
      initiativesList.map((item: any) => ({
        image: item.image,
        label: item.title,
        sublabel: item.cadence,
        link:
          item.link ||
          (events.some((event) => event.slug === item.linkedSlug)
            ? `/events/${item.linkedSlug}`
            : '/events'),
        alt: `${item.title} — EDC Acropolis`,
      })),
    [initiativesList, events]
  );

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
      {visibility.summit !== false && (() => {
        const summitImage = (summitConfig as { image?: string }).image || '/events/e-summit-2026-crest.png';
        return (
      <section
        id="summit"
        aria-label={summitConfig.title || 'E-Summit 2026 Coming Soon'}
        className="home-shell flex h-[200px] flex-col items-center justify-center gap-1.5 overflow-x-clip bg-[var(--color-1-mood)] px-4 sm:h-[316px] sm:gap-2 sm:px-0 lg:h-[328px]"
      >
        <InViewParticlesHost
          fallbackSrc={summitImage}
          fallbackAlt="E-Summit 2026 — Coming Soon"
        >
          <InteractiveParticles
            src={summitImage}
            alt="E-Summit 2026 — Coming Soon"
            allowUpload={false}
            background="transparent"
            preserveColor={true}
            adaptNeutral={true}
            lightMode={!isDark}
            neutralColor={isDark ? '#F1F0ED' : '#0B0D12'}
            reducedMotion={reducedMotion}
            maxDimension={380}
            size={1.44}
            randomness={0.05}
            depth={0.32}
            touchRadius={0.16}
            threshold={8}
          />
        </InViewParticlesHost>

        <p className="m-0 font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--ink-secondary)] select-none sm:text-xs sm:tracking-[0.26em]">
          Coming Soon
        </p>
      </section>
        );
      })()}

      {visibility.metrics !== false && (
      <section id="metrics" className="home-shell py-9 sm:py-12 lg:py-14">
        <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-7 sm:gap-4 sm:pb-5 md:flex-row md:items-end">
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
          {metricsList.length > 3 && (
            <div
              className={`grid grid-cols-1 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] ${
                metricsList.slice(3).length === 1
                  ? ''
                  : metricsList.slice(3).length === 2
                    ? 'sm:grid-cols-2 sm:divide-x sm:divide-y-0'
                    : 'sm:grid-cols-3 sm:divide-x sm:divide-y-0'
              }`}
            >
              {metricsList.slice(3).map((metric: any, index: number) => (
                <div
                  key={metric.label || index}
                  className={`px-6 py-7 sm:px-6 sm:py-8 lg:px-8 hover:bg-[var(--surface-subtle)] transition-colors ${
                    metricsList.slice(3).length === 1
                      ? 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-8 lg:px-10'
                      : 'flex flex-col justify-between'
                  }`}
                >
                  <div className={metricsList.slice(3).length === 1 ? 'sm:flex sm:items-baseline sm:gap-5' : ''}>
                    <p className="mb-0 whitespace-nowrap text-[clamp(1.65rem,2.2vw,2.1rem)] font-semibold leading-[1.08] text-[var(--color-2-mood)] tabular-nums">
                      <RollingStat value={metric.value} editorial replayOnHover={false} delay={0.18 + index * 0.05} />
                    </p>
                    <p className={`${metricsList.slice(3).length === 1 ? 'mt-2 sm:mt-0' : 'mt-2.5'} mb-0 text-sm font-medium text-[var(--color-2-mood)] sm:text-[15px]`}>
                      {metric.label}
                    </p>
                  </div>
                  <p className={`${metricsList.slice(3).length === 1 ? 'mt-1.5 sm:mt-0 sm:text-right' : 'mt-2'} mb-0 max-w-[38ch] text-xs leading-[1.6] text-[var(--ink-muted)] sm:text-[13px]`}>
                    {metric.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {visibility.initiatives !== false && (
      <section id="initiatives" className="w-full py-9 border-t border-[var(--border-hairline)] sm:border-t-0 sm:pt-2 sm:pb-12 lg:pb-14">
        <div className="home-shell">
          <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-7 sm:flex-row sm:items-end sm:gap-4 sm:pb-5">
            <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.initiatives?.title || 'Our Initiatives'}
            </h2>
            <Link href="/events" className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 self-start whitespace-nowrap text-sm font-medium text-[var(--color-2-mood)] transition-colors hover:text-[#C01E30] sm:self-auto">
              {content.sectionHeaders?.initiatives?.calendarLinkText || 'View event calendar'} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        {/* React Bits AccordionGallery (Extended fluid width on desktop, preserved mobile) */}
        <div className="home-wide">
          <AccordionGallery
            items={galleryItems}
            defaultIndex={1}
            expandRatio={0.52}
            height={460}
            gap={10}
            radius={16}
            accentColor="#C01E30"
            overlayColor="#060010"
            textColor="#ffffff"
            trigger="hover"
          />
        </div>
      </section>
      )}

      {/* ── Featured Content: Keynote Speakers Archive ── */}
      {visibility.speakers !== false && (
      <section id="speakers" className="w-full py-9 border-t border-[var(--border-hairline)] sm:border-t-0 sm:py-12 lg:py-14">
        <div className="home-shell">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3 border-b border-[var(--border-hairline)] pb-4 sm:mb-7 sm:pb-5">
            <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.speakers?.title || 'Guests We Hosted'}
            </h2>
            <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
              {content.sectionHeaders?.speakers?.badge || `${speakersList.length} speakers`}
            </span>
          </div>

          {/* Mobile Editorial Split Feature & Portrait Strip */}
        <div
          className="sm:hidden space-y-4"
          onTouchStart={() => setMobileSpeakerPaused(true)}
          onPointerDown={() => setMobileSpeakerPaused(true)}
        >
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
        </div>

        {/* Tablet & Desktop Coverflow (extends past standard content bounds) */}
        {hydrated && viewport !== 'mobile' && (
          <div className="hidden sm:block w-full max-w-[2200px] mx-auto overflow-x-clip">
            <GuestCoverflow guests={speakersList} autoplay={!reducedMotion} continuousSpeed={0.38} />
          </div>
        )}
      </section>
      )}

      {/* ── Separate Dedicated Angel Investors & VCs Section ── */}
      {visibility.investors !== false && (
      <section id="investors" className="w-full py-9 border-t border-[var(--border-hairline)] sm:py-12 lg:py-14">
        <div className="home-shell">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3 border-b border-[var(--border-hairline)] pb-4 sm:mb-7 sm:pb-5">
            <h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'}
            </h2>
            <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
              {content.sectionHeaders?.investors?.badge || `${investorsList.length} partners`}
            </span>
          </div>

          {/* Mobile Editorial Horizontal Venture Partner Track */}
        <div
          ref={mobileInvestorsRef}
          onTouchStart={() => setMobileInvestorPaused(true)}
          onPointerDown={() => setMobileInvestorPaused(true)}
          className="sm:hidden -mx-5 flex gap-3.5 overflow-x-auto snap-x snap-mandatory px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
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
        </div>

        {/* Tablet & Desktop 3D Slideshow (extends past standard content bounds) */}
        {hydrated && viewport !== 'mobile' && (
          <div className="hidden sm:flex w-full max-w-[2200px] mx-auto overflow-x-clip sm:h-[510px] md:h-[530px] relative items-center justify-center">
            <Smooth3DSlideshow
              slides={investorSlides}
              cardWidth={viewport === 'tablet' ? 360 : 420}
              cardHeight={viewport === 'tablet' ? 440 : 490}
              radius={4}
              tilt={12}
              sideTilt={7}
              gap={7}
              opacity={65}
              autoplay={!reducedMotion}
              transition={{ type: 'tween', duration: 0.48, delay: 1.5, ease: [0.22, 1, 0.36, 1] }}
              showTitle={true}
              titleColor="#ffffff"
            />
          </div>
        )}
      </section>
      )}

      {visibility.partners !== false && (
      <section className="mb-4 border-y border-[var(--border-hairline)] bg-[var(--surface)] sm:mb-10">
        <div className="py-9 sm:py-12 lg:py-14">
          <div className="home-shell">
            <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 sm:mb-7 sm:flex-row sm:items-end sm:gap-3 sm:pb-5"><h2 className="font-display m-0 text-[1.65rem] sm:text-[clamp(1.5rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">{(content.sectionHeaders as any)?.partners?.title || 'Organisations That Back Us'}</h2>{!reducedMotion && <p className="hidden sm:block m-0 text-xs text-[var(--ink-muted)]">Drag or swipe · <button type="button" className="px-1.5 py-0.5 underline" aria-pressed={partnersPaused} onClick={() => setPartnersPaused(value => !value)}>{partnersPaused ? 'Resume motion' : 'Pause motion'}</button></p>}</div>

            {/* Mobile Horizontally Scrollable Architectural Logo Showcase */}
            <div className="sm:hidden">
              <div className="-mx-5 flex items-center gap-6 overflow-x-auto snap-x snap-mandatory px-5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="region" aria-label="Institutional and investor partner organizations">
                {partnersList.map((partner) => (
                  <div
                    key={partner.name}
                    className="flex shrink-0 snap-start items-center gap-3.5 pr-6 border-r border-[var(--border-hairline)] last:border-r-0"
                  >
                    {partner.logo && (
                      <div className="flex h-16 w-36 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white p-2.5 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolvePartnerLogoSrc(partner.logo)}
                          alt={`${partner.name} logo`}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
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

            {/* Tablet & Desktop Paused / Reduced-Motion Grid */}
            {(reducedMotion || partnersPaused) && (
              <div className="hidden sm:grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-6 lg:grid-cols-3">
                {partnersList.map((partner) => (
                  <div key={partner.name} className="flex items-center gap-4 border-l border-[var(--border-hairline)] py-1.5 pl-4 sm:pl-5">
                    {partner.logo && (
                      <div className="flex h-16 w-36 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white p-2.5 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolvePartnerLogoSrc(partner.logo)}
                          alt={`${partner.name} logo`}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-display text-sm font-medium tracking-[-0.015em] text-[var(--color-2-mood)] sm:text-base">{partner.name}</p>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)] sm:mt-1">{partner.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Edge-to-edge Tablet & Desktop Partner Marquee */}
          {!(reducedMotion || partnersPaused) && hydrated && viewport !== 'mobile' && (
            <div className="hidden sm:block w-full max-w-[2560px] mx-auto overflow-x-clip">
              <LogoLoop logos={partnerLogos} speed={36} gap={40} logoHeight={88} hoverSpeed={0} fadeOut={false} scaleOnHover={false} draggable ariaLabel="Institutional and investor partner organizations" />
            </div>
          )}
        </div>
      </section>
      )}
    </div>
  );
}
