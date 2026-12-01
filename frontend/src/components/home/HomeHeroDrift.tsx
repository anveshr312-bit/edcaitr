'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, LayoutDashboard } from 'lucide-react';
import defaultSiteContent from '../../data/siteContent.json';
import { createClient } from '../../lib/supabase/client';
import {
  fetchAuthMeCached,
  fetchSiteContentCached,
  invalidateAuthMeCache,
} from '../../lib/clientCache';
import { KineticHeading } from '../ui/KineticHeading';

function getCurrentViewport(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth >= 1024) return 'desktop';
  if (window.innerWidth >= 640) return 'tablet';
  return 'mobile';
}

export function useHomeViewport() {
  const [viewport, setViewport] = useState<'mobile' | 'tablet' | 'desktop'>(getCurrentViewport);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const tablet = window.matchMedia('(min-width: 640px)');
    const sync = () => setViewport(desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'mobile');
    sync();
    desktop.addEventListener('change', sync);
    tablet.addEventListener('change', sync);
    return () => {
      desktop.removeEventListener('change', sync);
      tablet.removeEventListener('change', sync);
    };
  }, []);
  return viewport;
}

export function HomeHeroDrift() {
  const [content, setContent] = useState<any>(defaultSiteContent);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [role, setRole] = useState<string>('participant');
  const [fullName, setFullName] = useState<string>('');

  useEffect(() => {
    let active = true;

    void fetchSiteContentCached().then((data) => {
      if (active && data && data.hero) setContent(data);
    });

    const syncAuth = async (force = false) => {
      const data = await fetchAuthMeCached(force);
      if (!active) return;
      setUser(data.user);
      setRole(data.role);
      setFullName(data.profile?.full_name ?? '');
    };

    void syncAuth();

    const supabase = createClient();
    if (!supabase) return () => { active = false; };

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') return;
      invalidateAuthMeCache();
      void syncAuth(true);
    });

    return () => {
      active = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const hero = content.hero || defaultSiteContent.hero;
  const primaryBtn = hero.primaryBtn || { label: 'Explore Live Events', link: '/events' };
  const secondaryBtn = hero.secondaryBtn || { label: 'Sign in to portal', link: '/account' };

  const isStaff = ['director', 'advisor', 'core_team'].includes(role);

  let resolvedSecondaryLabel = secondaryBtn.label || 'Sign in to portal';
  let resolvedSecondaryLink = secondaryBtn.link || '/account';

  if (user) {
    if (isStaff) {
      resolvedSecondaryLabel = 'Workspace Hub';
      resolvedSecondaryLink = '/workspace';
    } else {
      resolvedSecondaryLabel = fullName ? `${fullName.split(' ')[0]}'s Dashboard` : 'Dashboard';
      resolvedSecondaryLink = '/account/dashboard';
    }
  }

  return (
    <section className="home-hero border-b border-[var(--border-hairline)] bg-[var(--color-1-mood)]">
      <div className="mx-auto max-w-[1200px] px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:pt-28 lg:pb-28">
        <p className="font-mono text-xs font-normal tracking-wide text-[var(--ink-muted)]">
          {hero.eyebrow || 'Entrepreneurship Development Cell · Acropolis Indore'}
        </p>

        <div className="mt-4 max-w-[920px] text-[clamp(2.25rem,4.8vw,4.25rem)] sm:mt-5">
          <KineticHeading
            as="h1"
            text={hero.headline || 'Student Venture Cell at'}
            accentText={hero.headlineAccent || 'Acropolis Indore'}
            breakBeforeAccent="md"
            replayKey={`home-hero-headline-${hero.headline}-${hero.headlineAccent}`}
            immediate
            className="font-display font-semibold leading-[1.04] tracking-[-0.03em] text-[var(--color-2-mood)]"
            accentClassName="text-[#C01E30] dark:text-[#D93848]"
          />
        </div>

        <p className="mt-5 max-w-[54ch] text-base leading-[1.65] text-[var(--ink-secondary)] sm:mt-6 sm:text-[1.0625rem]">
          {hero.description ||
            'Working alongside the AIIH Foundation at AITR, we help student founders take projects from early prototypes to DPIIT registration, pre-incubation grants, and angel pitches.'}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href={primaryBtn.link || '/events'}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#C01E30] px-5 text-sm font-medium text-white hover:bg-[#9E1625] transition-colors"
          >
            <span>{primaryBtn.label || 'Explore events'}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>

          <Link
            href={resolvedSecondaryLink}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] transition-colors"
          >
            {user && (
              <LayoutDashboard
                className="h-4 w-4 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
            )}
            <span>{resolvedSecondaryLabel}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
