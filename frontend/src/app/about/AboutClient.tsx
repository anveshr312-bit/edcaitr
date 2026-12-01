'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import defaultSiteContent from '../../data/siteContent.json';
import { BreadcrumbStructuredData } from '../../components/StructuredData';
import { fetchSiteContentCached } from '../../lib/clientCache';

export default function AboutClient() {
  const [content, setContent] = useState<any>(defaultSiteContent);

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
    <div style={{ display: 'grid', gap: 56 }}>
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', path: '/' },
          { name: 'About EDC & AIIH', path: '/about' },
        ]}
      />

      {/* Light Header Band */}
      <section
        className="card"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-hairline)',
          borderRadius: 'var(--radius-panel)',
          padding: 'clamp(32px, 4vw, 48px)',
          margin: 0,
        }}
      >
        <div style={{ maxWidth: 1100 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 10px',
              borderRadius: 4,
              background: 'var(--accent-tint)',
              border: '1px solid rgba(192,30,48,0.2)',
              marginBottom: 12,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--color-3-accent-personality)',
              }}
            />
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: 'var(--color-3-accent-personality)',
              }}
            >
              {about.heroEyebrow || 'Acropolis Group of Institutions'}
            </span>
          </div>
          <h1
            style={{
              margin: '0 0 12px',
              fontSize: 'clamp(1.8rem, 3.2vw, 2.6rem)',
              fontWeight: 800,
              lineHeight: 1.15,
              color: 'var(--text-primary)',
            }}
          >
            {about.heroTitle || 'About EDC AITR'}
          </h1>
          <p
            style={{
              margin: 0,
              color: 'var(--text-secondary)',
              fontSize: 15,
              maxWidth: 640,
              lineHeight: 1.65,
            }}
          >
            {about.heroSubtitle ||
              'The Entrepreneurship Development Cell (EDC) & AIIH Foundation at Acropolis Institute of Technology and Research, Indore.'}
          </p>
        </div>
      </section>

      {/* Purpose & Mission Narrative */}
      <section style={{ maxWidth: 1100, margin: '0 auto', width: '100%' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.4fr) minmax(240px, 1fr)',
            gap: 40,
            alignItems: 'start',
          }}
        >
          <div>
            <h2
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: 'var(--text-muted)',
                margin: '0 0 12px',
                borderLeft: '3px solid var(--color-3-accent-personality)',
                paddingLeft: 12,
              }}
            >
              Our Mission
            </h2>
            <div
              style={{
                fontSize: 'clamp(1.5rem, 2.8vw, 2.2rem)',
                fontWeight: 800,
                marginBottom: 20,
              }}
            >
              Bridging the Gap Between Industry &amp; Academia
            </div>
            <p
              style={{
                fontSize: 16,
                lineHeight: 1.75,
                color: 'var(--text-primary)',
                marginBottom: 16,
              }}
            >
              {about.mission ||
                'To create a high-velocity startup ecosystem within collegiate academia that provides direct seed access, mentorship from industry veterans, and legal-to-market execution.'}
            </p>
            <div
              style={{
                marginTop: 24,
                borderTop: '1px solid var(--border-hairline)',
                paddingTop: 16,
              }}
            >
              <h3
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  color: 'var(--text-muted)',
                  margin: '0 0 8px',
                  borderLeft: '3px solid var(--color-3-accent-personality)',
                  paddingLeft: 12,
                }}
              >
                Our Vision
              </h3>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: 'var(--text-secondary)', margin: 0 }}>
                {about.vision ||
                  'To establish Central India’s premier collegiate incubator producing DPIIT-recognized ventures and employment generation annually.'}
              </p>
            </div>
          </div>

          {/* Quick Metrics Aside */}
          <aside className="card" style={{ padding: '28px 24px', background: 'var(--surface-subtle)' }}>
            <h3
              style={{
                margin: '0 0 20px',
                fontSize: '1rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--text-muted)',
              }}
            >
              Ecosystem Numbers
            </h3>
            <div style={{ display: 'grid', gap: 16 }}>
              {IMPACT_STATS.map((s) => (
                <div
                  key={s.label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    borderBottom: '1px solid var(--border-hairline)',
                    paddingBottom: 10,
                  }}
                >
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{s.label}</span>
                  <strong style={{ fontSize: '1.4rem', color: 'var(--color-3-accent-personality)' }}>
                    {s.value}
                  </strong>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 24, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Active transit network connecting students across Indore, Dewas, Ujjain, and Maksi via Acropolis institutional transit.
            </div>
          </aside>
        </div>
      </section>

      {/* Core Objectives */}
      <section style={{ maxWidth: 1100, margin: '0 auto', width: '100%' }}>
        <div style={{ marginBottom: 28 }}>
          <h2
            style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: 'var(--text-muted)',
              margin: '0 0 8px',
              borderLeft: '3px solid var(--color-3-accent-personality)',
              paddingLeft: 12,
            }}
          >
            Strategic Framework
          </h2>
          <div style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.2rem)', fontWeight: 800 }}>
            Objectives Driving Our Work
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
          {objectives.map((o: any, idx: number) => (
            <div key={o.num || idx} className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontSize: '1.8rem',
                  fontWeight: 800,
                  color: 'var(--color-3-accent-personality)',
                  marginBottom: 8,
                  opacity: 0.9,
                }}
              >
                {o.num || `0${idx + 1}`}
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 700 }}>{o.title}</h3>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                {o.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Institutional Milestones Timeline */}
      {milestones && milestones.length > 0 && (
        <section style={{ maxWidth: 1100, margin: '0 auto', width: '100%' }}>
          <div style={{ marginBottom: 24 }}>
            <h2
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: 'var(--text-muted)',
                margin: '0 0 8px',
                borderLeft: '3px solid var(--color-3-accent-personality)',
                paddingLeft: 12,
              }}
            >
              Growth Journey
            </h2>
            <div style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.2rem)', fontWeight: 800 }}>
              Key Institutional Milestones
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            {milestones.map((m: any, idx: number) => (
              <div key={m.year || idx} className="card" style={{ padding: '20px' }}>
                <span style={{ fontSize: 18, fontWeight: 900, color: '#C01E30', display: 'block', marginBottom: 4 }}>
                  {m.year}
                </span>
                <h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700 }}>{m.title}</h4>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {m.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Action Footer */}
      <section style={{ maxWidth: 1100, margin: '0 auto', width: '100%', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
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
