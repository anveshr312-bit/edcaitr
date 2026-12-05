'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import defaultSiteContent from '../../data/siteContent.json';
import { BreadcrumbStructuredData } from '../../components/StructuredData';
import { fetchSiteContentCached } from '../../lib/clientCache';

export default function AboutClient() {
  const [content, setContent] = useState<any>(defaultSiteContent);
  const [mobileSection, setMobileSection] = useState<'mission' | 'objectives' | 'milestones'>('mission');

  useEffect(() => {
    let active = true;
    void fetchSiteContentCached().then((data) => {
      if (active && data && data.about) setContent(data);
    });
    return () => { active = false; };
  }, []);

  const about = content.about || defaultSiteContent.about;
  const objectives = about.objectives || defaultSiteContent.about.objectives;
  const milestones = about.milestones || defaultSiteContent.about.milestones;

  const IMPACT_STATS = [
    { label: 'Audience Reach', value: '2 Lakh+' },
    { label: 'Community Following', value: '5,000+' },
    { label: 'Operational Teams', value: '12' },
    { label: 'VC & Angel Partners', value: '15+' },
  ];

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3.5 py-4 sm:px-6 sm:py-10 space-y-5 sm:space-y-12">
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', path: '/' },
          { name: 'About EDC & AIIH', path: '/about' },
        ]}
      />

      {/* Light Header Band */}
      <section className="card p-4 sm:p-10">
        <div className="max-w-3xl">
          <p className="mb-1.5 text-xs font-semibold text-[#C01E30]">
            {about.heroEyebrow || 'Acropolis Group of Institutions'}
          </p>
          <h1 className="mb-2 font-display text-2xl sm:text-4xl font-semibold leading-tight text-[var(--text-primary)]">
            {about.heroTitle || 'About EDC AITR'}
          </h1>
          <p className="m-0 text-xs sm:text-[15px] leading-relaxed text-[var(--text-secondary)] max-w-[64ch]">
            {about.heroSubtitle ||
              'The Entrepreneurship Development Cell (EDC) & AIIH Foundation at Acropolis Institute of Technology and Research, Indore.'}
          </p>
        </div>
      </section>

      {/* Mobile Compact Switcher */}
      <div
        className="md:hidden grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
      >
        {(
          [
            { id: 'mission', label: 'Mission' },
            { id: 'objectives', label: 'Objectives' },
            { id: 'milestones', label: 'Milestones' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMobileSection(t.id)}
            className={`rounded-xl border-none py-2 text-xs font-semibold transition-all cursor-pointer ${
              mobileSection === t.id
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                : 'bg-transparent text-[var(--text-muted)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Purpose & Mission Narrative */}
      <section className={`${mobileSection === 'mission' ? 'grid' : 'hidden md:grid'} grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start`}>
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div>
            <h2 className="mb-3 border-l-[3px] border-[#C01E30] pl-3 text-xs font-semibold tracking-wide text-[var(--text-muted)]">
              Our Mission
            </h2>
            <p className="font-display text-2xl sm:text-3xl font-semibold leading-snug text-[var(--text-primary)] mb-4">
              Bridging the Gap Between Industry &amp; Academia
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--text-primary)]">
              {about.mission ||
                'To create a high-velocity startup ecosystem within collegiate academia that provides direct seed access, mentorship from industry veterans, and legal-to-market execution.'}
            </p>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h3 className="mb-2 border-l-[3px] border-[#C01E30] pl-3 text-xs font-semibold tracking-wide text-[var(--text-muted)]">
              Our Vision
            </h3>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
              {about.vision ||
                'To establish Central India’s premier collegiate incubator producing DPIIT-recognized ventures and employment generation annually.'}
            </p>
          </div>
        </div>

        {/* Quick Metrics Aside */}
        <aside className="card lg:col-span-5 p-5 sm:p-6 bg-[var(--surface-subtle)]">
          <h3 className="mb-4 text-sm font-semibold text-[var(--text-muted)]">
            Ecosystem numbers
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
            {IMPACT_STATS.map((s) => (
              <div
                key={s.label}
                className="flex flex-col lg:flex-row lg:items-baseline justify-between gap-1 border-b border-[var(--border-hairline)] pb-2.5"
              >
                <span className="text-xs sm:text-sm text-[var(--text-secondary)]">{s.label}</span>
                <strong className="font-display text-lg sm:text-xl font-semibold text-[#C01E30] tabular-nums shrink-0">
                  {s.value}
                </strong>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
            Active transit network connecting students across Indore, Dewas, Ujjain, and Maksi via Acropolis institutional transit.
          </p>
        </aside>
      </section>

      {/* Core Objectives */}
      <section className={`${mobileSection === 'objectives' ? 'block' : 'hidden md:block'} space-y-5`}>
        <div>
          <h2 className="mb-2 border-l-[3px] border-[#C01E30] pl-3 text-xs font-semibold tracking-wide text-[var(--text-muted)]">
            Strategic Framework
          </h2>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            Objectives Driving Our Work
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {objectives.map((o: any, idx: number) => (
            <div key={o.num || idx} className="card p-5 sm:p-6 flex flex-col">
              <div className="font-display text-xl font-semibold text-[#C01E30] mb-2 tabular-nums">
                {o.num || `0${idx + 1}`}
              </div>
              <h3 className="mb-2 text-base font-semibold text-[var(--text-primary)]">{o.title}</h3>
              <p className="m-0 text-sm text-[var(--text-secondary)] leading-relaxed">
                {o.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Institutional Milestones Timeline */}
      {milestones && milestones.length > 0 && (
        <section className={`${mobileSection === 'milestones' ? 'block' : 'hidden md:block'} space-y-5`}>
          <div>
            <h2 className="mb-2 border-l-[3px] border-[#C01E30] pl-3 text-xs font-semibold tracking-wide text-[var(--text-muted)]">
              Growth Journey
            </h2>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
              Key Institutional Milestones
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {milestones.map((m: any, idx: number) => (
              <div key={m.year || idx} className="card p-5">
                <span className="font-display text-base font-semibold text-[#C01E30] block mb-1 tabular-nums">
                  {m.year}
                </span>
                <h4 className="mb-1.5 text-sm sm:text-[15px] font-semibold text-[var(--text-primary)]">
                  {m.title}
                </h4>
                <p className="m-0 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {m.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Action Footer */}
      <section className="flex flex-wrap gap-3 pt-1">
        <Link href="/events" className="btn btn-primary">
          Browse Events &amp; E-Summit
        </Link>
        <Link href="/team" className="btn">
          Meet Leadership &amp; Teams
        </Link>
        <Link href="/contact" className="btn">
          Contact &amp; Partnerships
        </Link>
      </section>
    </div>
  );
}
