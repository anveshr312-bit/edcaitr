'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();
  const { reducedMotion } = useMotionSystem();
  const [activeInitiativeIndex, setActiveInitiativeIndex] = useState(0);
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

  const partnerLogos: LogoNodeItem[] = useMemo(
    () =>
      PARTNER_ORGANIZATIONS.map((partner) => ({
        title: partner.name,
        ariaLabel: `${partner.name} — ${partner.role}`,
        hoverColor: '#C01E30',
        node: (
          <div className="border-l border-[var(--border-hairline)] py-1.5 pl-6 pr-2 text-left">
            <p className="font-display whitespace-nowrap text-base font-semibold tracking-[-0.015em] text-[var(--color-2-mood)]">
              {partner.name}
            </p>
            <p className="mt-1 whitespace-nowrap text-xs text-[var(--ink-muted)]">{partner.role}</p>
          </div>
        ),
      })),
    []
  );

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
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <p className="font-mono-data text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">
              {summitConfig.badge || 'Annual flagship conclave'}
            </p>
            <p className="font-mono-data text-xs text-[var(--ink-muted)]">EDC AITR · Acropolis Indore</p>
          </div>
          <div className="grid grid-cols-1 items-start gap-8 pt-7 sm:pt-9 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <h2 className="m-0">
                <span className="font-display block text-[clamp(2.35rem,4.2vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-[var(--color-2-mood)]">
                  {summitConfig.title || 'E-Summit'}
                </span>
                <span className="mt-2.5 block font-display text-lg font-normal text-[var(--ink-secondary)] sm:text-xl">
                  {summitConfig.subtitle || 'Annual Entrepreneurship Conclave'}
                </span>
              </h2>
              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 sm:mt-8 sm:grid-cols-2 sm:gap-6">
                <div>
                  <dt className="font-mono-data text-xs text-[var(--ink-muted)]">Schedule</dt>
                  <dd className="mt-1 text-sm font-medium text-[#C01E30] dark:text-[#E67C87] sm:text-[15px]">
                    {summitConfig.datesText || 'Dates to be announced'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-data text-xs text-[var(--ink-muted)]">Venue</dt>
                  <dd className="mt-1 text-sm font-medium text-[var(--color-2-mood)] sm:text-[15px]">
                    {summitConfig.venue || 'AITR Main Auditorium, Indore'}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-col justify-between lg:col-span-6 lg:border-l lg:border-[var(--border-hairline)] lg:pl-10 xl:pl-12">
              <p className="max-w-[52ch] text-base leading-[1.7] text-[var(--ink-secondary)] sm:text-[1.0625rem]">
                {summitConfig.summary ||
                  'Our annual campus conclave bringing founders, keynote speakers, angel investors, and student builders together at AITR Indore.'}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-4 sm:mt-8">
                {fokusEvent && (
                  <Link
                    href={`/events/${fokusEvent.slug}`}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C01E30] px-4 text-sm font-medium text-white hover:bg-[#9E1625] transition-colors"
                  >
                    <span>View conclave details</span>
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {visibility.metrics !== false && (
      <section id="metrics" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">
              {content.sectionHeaders?.metrics?.eyebrow || 'Ecosystem track record'}
            </p>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.metrics?.title || 'Numbers We Hit'}
            </h2>
          </div>
          <p className="max-w-[44ch] text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
            {content.sectionHeaders?.metrics?.subtitle || 'Outcomes across Acropolis Indore cohorts, AIIH Foundation programs, and campus summits.'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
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

      {visibility.initiatives !== false && (
      <section id="initiatives" className="mx-auto max-w-[1200px] px-4 pb-16 sm:px-6 sm:pb-20 lg:pb-24">
        <div className="mb-7 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:mb-8 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">
              {content.sectionHeaders?.initiatives?.eyebrow || 'Year-round programs'}
            </p>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.initiatives?.title || 'Our Initiatives'}
            </h2>
          </div>
          <Link href="/events" className="inline-flex items-center gap-1.5 self-start whitespace-nowrap text-sm font-medium text-[var(--color-2-mood)] transition-colors hover:text-[#C01E30] sm:self-auto">
            {content.sectionHeaders?.initiatives?.calendarLinkText || 'View event calendar'} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
        <AccordionGallery items={galleryItems} defaultIndex={0} orientation={viewport === 'mobile' ? 'vertical' : 'horizontal'} accentColor="#C01E30" overlayColor="#101011" height={viewport === 'mobile' ? 540 : viewport === 'tablet' ? 390 : 440} gap={viewport === 'mobile' ? 8 : 10} radius={8} expandRatio={viewport === 'mobile' ? 0.44 : 0.52} parallax={0.3} trigger={viewport === 'mobile' ? 'click' : 'hover'} grayscale inactiveGrayscale={0.32} inactiveDim={0.28} onActiveChange={setActiveInitiativeIndex} />
        {activeInitiative && <div aria-live="polite" className="mt-6 grid grid-cols-1 items-start gap-5 border-y border-[var(--border-hairline)] py-6 sm:mt-7 sm:py-7 lg:grid-cols-12 lg:items-center lg:gap-8"><div className="lg:col-span-9"><div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-mono-data font-medium text-[#C01E30] dark:text-[#E67C87] tabular-nums">{String(activeInitiativeIndex + 1).padStart(2, '0')} · {activeInitiative.code}</span><span aria-hidden="true" className="text-[var(--border-strong)]">/</span><span className="font-mono-data text-xs text-[var(--ink-muted)]">{activeInitiative.cadence}</span></div><h3 className="font-display mt-2 text-xl font-semibold tracking-[-0.02em] text-[var(--color-2-mood)] sm:text-2xl">{activeInitiative.title}</h3><p className="mt-2 max-w-[64ch] text-sm leading-[1.65] text-[var(--ink-secondary)] sm:text-[15px]">{activeInitiative.summary}</p></div><div className="flex lg:col-span-3 lg:justify-end">{galleryItems[activeInitiativeIndex]?.link && <Link href={galleryItems[activeInitiativeIndex].link!} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors">Inspect program <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}</div></div>}
      </section>
      )}

      {/* ── Keynote Speakers Archive ── */}
      {visibility.speakers !== false && (
      <section id="speakers" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">
              {content.sectionHeaders?.speakers?.eyebrow || 'Keynote speakers archive'}
            </p>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.speakers?.title || 'Guests We Hosted'}
            </h2>
          </div>
          <span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">
            {content.sectionHeaders?.speakers?.badge || `${speakersList.length} keynote speakers`}
          </span>
        </div>
        <GuestCoverflow guests={speakersList} />
      </section>
      )}

      {/* ── Separate Dedicated Angel Investors & VCs Section ── */}
      {visibility.investors !== false && (
      <section id="investors" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:py-24 border-t border-[var(--border-hairline)]">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">
              {content.sectionHeaders?.investors?.eyebrow || 'Venture capital & angel syndicates'}
            </p>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">
              {content.sectionHeaders?.investors?.title || 'Angel Investors & VCs'}
            </h2>
          </div>
          <span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">
            {content.sectionHeaders?.investors?.badge || `${investorsList.length} venture partners`}
          </span>
        </div>

        <div className="w-full h-[480px] sm:h-[540px] md:h-[580px] relative flex items-center justify-center">
          <Smooth3DSlideshow
            slides={investorSlides}
            cardWidth={viewport === 'mobile' ? 290 : viewport === 'tablet' ? 360 : 420}
            cardHeight={viewport === 'mobile' ? 380 : viewport === 'tablet' ? 440 : 490}
            radius={4}
            tilt={12}
            sideTilt={7}
            gap={viewport === 'mobile' ? 5 : 7}
            opacity={65}
            showTitle={true}
            titleColor="#ffffff"
          />
        </div>
      </section>
      )}

      {visibility.partners !== false && (
      <section className="mb-12 border-y border-[var(--border-hairline)] bg-[var(--surface)] sm:mb-16">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-16 lg:py-20">
          <div className="mb-8 flex flex-col justify-between gap-3 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end"><div><p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">Institutional &amp; investor backing</p><h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--color-2-mood)]">Organisations That Back Us</h2></div>{!reducedMotion && <p className="text-xs text-[var(--ink-muted)]">Drag or swipe · <button type="button" className="underline" aria-pressed={partnersPaused} onClick={() => setPartnersPaused(value => !value)}>{partnersPaused ? 'Resume motion' : 'Pause motion'}</button></p>}</div>
          {reducedMotion || partnersPaused ? <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">{PARTNER_ORGANIZATIONS.map((partner) => <div key={partner.name} className="border-l border-[var(--border-hairline)] py-1 pl-5"><p className="font-display text-base font-medium tracking-[-0.015em] text-[var(--color-2-mood)]">{partner.name}</p><p className="mt-1 text-xs text-[var(--ink-secondary)]">{partner.role}</p></div>)}</div> : <LogoLoop logos={partnerLogos} speed={30} gap={44} logoHeight={56} hoverSpeed={0} fadeOut fadeOutWidth={0.1} scaleOnHover={false} draggable ariaLabel="Institutional and investor partner organizations" />}
        </div>
      </section>
      )}

      {currentEvents.length > 0 && <section className="mx-auto max-w-[1200px] px-4 pb-16 sm:px-6 sm:pb-20">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4"><div><p className="font-mono-data mb-1.5 text-xs font-normal text-[#C01E30] dark:text-[#E67C87]">Live schedule</p><h2 className="font-display text-2xl font-semibold text-[var(--color-2-mood)] sm:text-3xl">Events &amp; Registration</h2></div><Link href="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-2-mood)] hover:text-[#C01E30]">All events <ArrowRight className="h-4 w-4" strokeWidth={1.5} /></Link></div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{currentEvents.map((event) => <article key={event.id} className="flex flex-col border-t border-[var(--border-strong)] bg-[var(--surface)] p-5"><div className="flex items-center justify-between gap-3"><span className="font-mono-data text-xs capitalize text-[#C01E30]">{eventAvailability(event).lifecycle}</span><span className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">{event.is_paid && event.fee_amount ? `₹${event.fee_amount}` : 'Free'}</span></div><h3 className="font-display mt-4 text-xl font-semibold text-[var(--color-2-mood)]">{event.title}</h3>{event.summary && <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">{event.summary}</p>}<p className="font-mono-data mt-4 text-xs text-[var(--ink-muted)]">{formatEventDate(event.starts_at)}{event.venue ? ` · ${event.venue}` : ''}</p><Link href={`/events/${event.slug}`} className="mt-5 inline-flex items-center gap-2 self-start text-sm font-medium text-[#C01E30] hover:underline">View event details <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} /></Link></article>)}</div>
      </section>}

      {visibility.reachOut !== false && (
      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <div className="studio-card p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 md:flex-row md:items-end"><div><p className="mb-1.5 font-mono text-xs text-[#C01E30] dark:text-[#E67C87]">Direct intake</p><h2 className="font-display text-2xl font-semibold text-[var(--color-2-mood)] sm:text-3xl">Reach Out to Us</h2></div><a href="https://instagram.com/edc_acropolis" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] md:self-auto"><Camera className="h-4 w-4" strokeWidth={1.5} />@edc_acropolis<ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} /></a></div>
          <div className="grid grid-cols-1 gap-6 pt-6 md:grid-cols-3">
            {[{ num: '01', tag: 'Founders', title: 'Student Founders', body: 'Connect for AIIH venture incubation, fablab hours, or DPIIT and NIDHI-EIR grant guidance.', action: 'Submit startup brief', href: '/contact' }, { num: '02', tag: 'Partners', title: 'Corporate Sponsors & VCs', body: 'Partner with E-Summit, judge PitchBiz Investment Arena, or sponsor Kriyeta hackathon tracks.', action: 'Request partnership deck', href: '/contact' }, { num: '03', tag: 'Recruitment', title: 'Student Team Applicants', body: 'Join one of the operational domains powering Acropolis Indore campus events.', action: 'Apply to join EDC', href: '/account/apply' }].map((item, index) => <div key={item.num} className={`flex flex-col justify-between space-y-3 ${index > 0 ? 'md:border-l md:border-[var(--border-hairline)] md:pl-6' : ''}`}><div><p className="font-mono-data text-xs text-[var(--ink-muted)] tabular-nums">{item.num} · {item.tag}</p><h3 className="font-display mt-1.5 text-base font-medium text-[var(--color-2-mood)]">{item.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.body}</p></div><Link href={item.href} className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors">{item.action}<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link></div>)}
          </div>
          <div className="font-mono-data mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-hairline)] pt-5 text-xs text-[var(--ink-muted)]"><MapPin className="h-3.5 w-3.5 text-[#C01E30]" strokeWidth={1.5} /><span>Acropolis Institute of Technology &amp; Research, Manglia Square, Indore</span><Handshake className="ml-1 h-3.5 w-3.5 text-[#C01E30]" strokeWidth={1.5} /><span>Backed by AIIH Foundation</span></div>
        </div>
      </section>
      )}
    </div>
  );
}
