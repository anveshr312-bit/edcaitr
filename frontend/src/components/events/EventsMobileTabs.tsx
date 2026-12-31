'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, Calendar, CheckCircle2, MapPin, Ticket } from 'lucide-react';

interface UserRegistration {
  id: string;
  status: string;
  payment_status: string;
  created_at: string;
  events: {
    id?: string;
    title: string;
    slug: string;
    starts_at: string | null;
    venue: string | null;
    poster_ref: string | null;
  } | null;
}

interface UserCertificate {
  id: string;
  certificate_code: string;
  title: string;
  issued_at: string;
  event_id?: string;
  events: {
    title: string;
    slug: string;
  } | null;
}

interface EventsMobileTabsProps {
  passesCount?: number;
  upcomingNode: ReactNode;
  passesNode?: ReactNode;
  legacyNode: ReactNode;
}

export function EventsMobileTabs({
  upcomingNode,
  legacyNode,
}: EventsMobileTabsProps) {
  const [tab, setTab] = useState<'explore' | 'passes' | 'legacy'>('explore');
  const [registrations, setRegistrations] = useState<UserRegistration[]>([]);
  const [certificates, setCertificates] = useState<UserCertificate[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/events/my-passes')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.registrations)) setRegistrations(data.registrations);
        if (Array.isArray(data.certificates)) setCertificates(data.certificates);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const passesCount = registrations.length + certificates.length;

  const passesSection =
    passesCount > 0 ? (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#C01E30]" />
            <h2 className="text-xs font-semibold tracking-wide text-[#C01E30] dark:text-[#E67C87]">
              Events You Registered &amp; Verified Certificates
            </h2>
          </div>
          <Link
            href="/portal/registrations"
            className="text-xs font-medium text-muted-foreground hover:text-[#C01E30] transition-colors inline-flex items-center gap-1 shrink-0"
          >
            <span>Manage all passes</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {registrations.map((reg) => {
            const ev = Array.isArray(reg.events) ? (reg.events[0] ?? null) : reg.events;
            const matchingCert = certificates.find(
              (c) => (c.event_id && ev?.id && c.event_id === ev.id) || c.events?.slug === ev?.slug
            );

            return (
              <div
                key={reg.id}
                className="rounded-2xl border border-border/70 bg-card p-5 flex flex-col justify-between hover:border-border transition-all shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="h-3 w-3" />
                      {reg.status === 'confirmed' ? 'Pass confirmed' : reg.status}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                      {reg.payment_status === 'free' ? 'Free pass' : reg.payment_status}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-foreground leading-snug">
                      {ev?.title ?? 'Registered Event'}
                    </h3>
                    {ev?.venue && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <MapPin className="h-3 w-3 text-muted-foreground/70" />
                        <span>{ev.venue}</span>
                      </p>
                    )}
                  </div>

                  {matchingCert && (
                    <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-2.5 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                        <Award className="h-4 w-4 shrink-0" />
                        <span className="font-semibold truncate">{matchingCert.title}</span>
                      </div>
                      <Link
                        href="/portal/certificates"
                        className="text-[11px] font-medium underline hover:text-amber-800 dark:hover:text-amber-300 shrink-0"
                      >
                        View cert →
                      </Link>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-border/40 flex items-center justify-between gap-2">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground/70" />
                    <span>
                      {ev?.starts_at
                        ? new Date(ev.starts_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            timeZone: 'Asia/Kolkata',
                          })
                        : 'Schedule TBA'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {ev?.slug && (
                      <Link
                        href={`/events/${ev.slug}`}
                        className="px-2.5 py-1.5 rounded-lg border border-border/60 hover:bg-secondary text-[11px] font-medium transition-colors"
                      >
                        Details
                      </Link>
                    )}
                    <Link
                      href={`/portal/registrations/${reg.id}`}
                      className="px-3 py-1.5 rounded-lg bg-[#C01E30] hover:bg-[#a01828] text-white text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                    >
                      <Ticket className="h-3 w-3" />
                      <span>View pass</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}

          {certificates
            .filter(
              (c) =>
                !registrations.some((r) => {
                  const ev = Array.isArray(r.events) ? r.events[0] : r.events;
                  return (c.event_id && ev?.id && c.event_id === ev.id) || c.events?.slug === ev?.slug;
                })
            )
            .map((cert) => {
              const certEv = Array.isArray(cert.events) ? cert.events[0] : cert.events;
              return (
                <div
                  key={cert.id}
                  className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 flex flex-col justify-between hover:border-amber-500/50 transition-all shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                        <Award className="h-3 w-3" />
                        Official credential
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground truncate tabular-nums">
                        {cert.certificate_code}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-foreground leading-snug">
                        {cert.title}
                      </h3>
                      {certEv?.title && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Conferred for {certEv.title}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border/40 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Issued{' '}
                      {new Date(cert.issued_at).toLocaleDateString('en-IN', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <Link
                      href="/portal/certificates"
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                    >
                      <Award className="h-3 w-3" />
                      <span>View certificate</span>
                    </Link>
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    ) : null;

  return (
    <>
      <div
        className="md:hidden grid gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]"
        style={{
          display: 'grid',
          gridTemplateColumns: passesCount > 0 ? 'repeat(3, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('explore')}
          className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
            tab === 'explore'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Live &amp; Upcoming
        </button>

        {passesCount > 0 && (
          <button
            type="button"
            onClick={() => setTab('passes')}
            className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
              tab === 'passes'
                ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
                : 'bg-transparent text-[var(--text-muted)]'
            }`}
          >
            My Passes ({passesCount})
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab('legacy')}
          className={`rounded-xl border-none py-2 px-2 text-xs font-semibold transition-all cursor-pointer ${
            tab === 'legacy'
              ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] shadow-xs'
              : 'bg-transparent text-[var(--text-muted)]'
          }`}
        >
          Gallery &amp; Legacy
        </button>
      </div>

      <div className="space-y-8 sm:space-y-12">
        {passesSection && <div className={tab === 'passes' ? 'block' : 'hidden md:block'}>{passesSection}</div>}
        <div className={tab === 'explore' ? 'block' : 'hidden md:block'}>{upcomingNode}</div>
        <div className={tab === 'legacy' ? 'block' : 'hidden md:block'}>{legacyNode}</div>
      </div>
    </>
  );
}
