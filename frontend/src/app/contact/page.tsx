'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { MapPin, Clock, Camera } from 'lucide-react';
import defaultSiteContent from '../../data/siteContent.json';
import { fetchSiteContentCached } from '../../lib/clientCache';

export default function ContactPage() {
  const [content, setContent] = useState<any>(defaultSiteContent);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [isError, setIsError] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'form' | 'desks'>('form');

  useEffect(() => {
    let active = true;
    void fetchSiteContentCached().then((data) => {
      if (active && data && data.contact) setContent(data);
    });
    return () => { active = false; };
  }, []);

  const contactData = content.contact || defaultSiteContent.contact;
  const channels = contactData.channels || defaultSiteContent.contact.channels;
  const hours = contactData.hours || defaultSiteContent.contact.hours;
  const instagram = contactData.instagram || defaultSiteContent.contact.instagram;
  const venue = contactData.venue || defaultSiteContent.contact.venue;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setStatus('');
    setIsError(false);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send inquiry.');

      setStatus('Thank you. Your message has been received by the EDC Acropolis Secretariat.');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setIsError(true);
      setStatus(err instanceof Error ? err.message : 'Unable to submit inquiry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3.5 py-4 sm:px-6 sm:py-10 space-y-5 sm:space-y-10">
      {/* Light Header Band */}
      <section className="card p-4 sm:p-10">
        <div className="max-w-3xl">
          <h1 className="mb-2 font-display text-2xl sm:text-4xl font-semibold leading-tight text-[var(--text-primary)]">
            {contactData.title || 'Contact & Partnerships'}
          </h1>
          <p className="m-0 text-xs sm:text-[15px] leading-relaxed text-[var(--text-secondary)] max-w-[64ch]">
            {contactData.description || 'Partner with E-Summit 2026, sponsor an event track, inquire about startup pitching, or connect with the EDC Acropolis Secretariat and AIIH Foundation.'}
          </p>
        </div>
      </section>

      {/* Mobile Compact Switcher */}
      <div
        className="md:hidden grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
      >
        <button
          type="button"
          onClick={() => setMobilePanel('form')}
          className={`rounded-xl border-none py-2 text-xs font-semibold transition-all cursor-pointer ${
            mobilePanel === 'form'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Send Message
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('desks')}
          className={`rounded-xl border-none py-2 text-xs font-semibold transition-all cursor-pointer ${
            mobilePanel === 'desks'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Desks &amp; Campus
        </button>
      </div>

      {/* Main Grid: Form Left, Institutional Info Right (stacks 1 col on mobile) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Form Card */}
        <div className={`${mobilePanel === 'form' ? 'block' : 'hidden md:block'} card lg:col-span-7 p-4 sm:p-7 min-w-0`}>
          <h2 className="mb-2 font-display text-xl font-semibold text-[var(--text-primary)]">
            Send Us a Message
          </h2>
          <p className="mb-6 text-sm text-[var(--text-secondary)]">
            Inquiries are routed directly to the cell coordinators and responded to within 1–2 working days.
          </p>

          {status && !isError ? (
            <div className="rounded-lg border border-emerald-600/25 bg-emerald-600/10 p-6 text-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 block">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <p className="m-0 font-semibold text-sm text-[var(--success)]">{status}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid gap-4 !max-w-none w-full">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="grid gap-1.5 min-w-0">
                  <span className="font-semibold text-[13px]">Full Name *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="Your name"
                    className="w-full min-w-0"
                  />
                </label>
                <label className="grid gap-1.5 min-w-0">
                  <span className="font-semibold text-[13px]">Email Address *</span>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@domain.com"
                    className="w-full min-w-0"
                  />
                </label>
              </div>

              <label className="grid gap-1.5 min-w-0">
                <span className="font-semibold text-[13px]">Subject / Partnership Track *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. E-Summit 2026 Sponsorship / PitchBiz Inquiry"
                  className="w-full min-w-0"
                />
              </label>

              <label className="grid gap-1.5 min-w-0">
                <span className="font-semibold text-[13px]">Message *</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Provide details about your query, startup, or partnership proposal"
                  className="w-full min-w-0 resize-y"
                />
              </label>

              {status && isError && (
                <p role="status" aria-live="polite" className="m-0 text-sm text-[var(--danger)]">
                  {status}
                </p>
              )}

              <button type="submit" className="btn btn-primary w-fit" disabled={busy}>
                {busy ? 'Sending…' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>

        {/* Sidebar: Official Desk Channels & Campus Location */}
        <aside className={`${mobilePanel === 'desks' ? 'grid' : 'hidden md:grid'} lg:col-span-5 gap-4 min-w-0`}>
          {/* Official Secretariat Desks Card */}
          <div className="card p-5 sm:p-6">
            <h3 className="mb-3.5 text-[13px] font-semibold text-[var(--text-muted)]">
              Official communication channels
            </h3>
            <div className="grid gap-3.5">
              {channels.map((ch: any, idx: number) => (
                <div
                  key={ch.id || idx}
                  className={idx < channels.length - 1 ? 'border-b border-[var(--border-hairline)] pb-2.5' : ''}
                >
                  <div className="font-semibold text-[13px] text-[var(--text-primary)]">{ch.title}</div>
                  <div className="mt-0.5 text-[13px] font-medium text-[#C01E30] break-all">
                    {ch.email}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {ch.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Operating Hours Card */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-[#C01E30] shrink-0" strokeWidth={1.5} />
              <h3 className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                {hours.title || 'Office Working Hours'}
              </h3>
            </div>
            <p className="m-0 text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {hours.timing || 'Monday – Saturday · 09:30 to 17:30 IST'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {hours.notes || 'Closed on 2nd & 4th Saturdays, Sundays, and public holidays.'}
            </p>
          </div>

          {/* Official Instagram & LinkedIn Card */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <Camera className="h-4 w-4 text-[#C01E30] shrink-0" strokeWidth={1.5} />
              <h3 className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                Official Channels
              </h3>
            </div>
            <p className="mb-3 text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {instagram.description || 'Live conclave broadcasts, speaker announcements, and event highlights.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={instagram.url || 'https://www.instagram.com/edc_acropolis'}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary text-xs px-3.5 py-1.5 w-fit"
              >
                {instagram.handle || '@edc_acropolis'} →
              </a>
              <a
                href={contactData.linkedin?.url || 'https://www.linkedin.com/company/edc-acropolis'}
                target="_blank"
                rel="noopener noreferrer"
                className="btn text-xs px-3.5 py-1.5 w-fit"
              >
                LinkedIn →
              </a>
            </div>
          </div>

          {/* Campus Location Card */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="h-4 w-4 text-[#C01E30] shrink-0" strokeWidth={1.5} />
              <h3 className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                {venue.title || 'Campus Venue & Secretariat'}
              </h3>
            </div>
            <p className="mb-1 text-[13px] font-semibold text-[var(--text-primary)]">
              {venue.institution || 'Acropolis Group of Institutions, Indore'}
            </p>
            <p className="m-0 text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {venue.address || 'Bypass Road, Manglia Square, Indore, Madhya Pradesh 453771'}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {venue.transit || 'Transit: Direct Acropolis institutional transit active from Indore, Dewas, Ujjain, and Maksi.'}
            </p>
          </div>
        </aside>
      </section>
    </div>
  );
}
