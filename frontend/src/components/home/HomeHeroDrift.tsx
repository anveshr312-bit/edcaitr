'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Zap, LayoutDashboard } from 'lucide-react';
import { DRIFT_WALL_TILES } from '../../data/seedData';
import { useTheme } from '../../context/ThemeContext';
import dynamic from 'next/dynamic';
import { useMotionSystem } from '../../context/MotionContext';
import defaultSiteContent from '../../data/siteContent.json';
import { createClient } from '../../lib/supabase/client';
import {
  fetchAuthMeCached,
  fetchSiteContentCached,
  invalidateAuthMeCache,
} from '../../lib/clientCache';
const DriftWall = dynamic(() => import('../ui/DriftWall').then(module => module.DriftWall), { ssr: false });
import { KineticHeading } from '../ui/KineticHeading';
import { LiquidButton } from '../ui/LiquidButton';

/**
 * ============================================================================
 * HERO_CONFIG — Organized by element!
 * Search for any element ("headline", "description", "buttons", "bottomStrip")
 * to edit its text, size, typography, color, and spacing in one place.
 * ============================================================================
 */
export const HERO_CONFIG = {
  // 1. OVERALL HERO SECTION POSITION & PADDING
  container: {
    align: 'center' as 'center' | 'left' | 'right', // 'center' | 'left' | 'right'
    paddingClass: 'px-4 py-10 sm:px-0 sm:py-16 lg:py-20',
  },

  // 2. MAIN HEADLINE (e.g. "Empowering the Next Wave of Student Founders" / "From Curious Minds To Fearless Founders.")
  headline: {
    // Fallback text (live text comes from Workspace Content if set)
    fallbackText: 'From Curious Minds To',
    fallbackAccentText: 'Fearless Founders',
    // Size & Width
    fontSize: 'clamp(2.25rem, 6vw, 5.5rem)',
    maxWidth: '1350px',
    // Typography
    fontClass: 'font-display', // 'font-display' | 'font-sans' | 'font-mono'
    weightClass: 'font-bold',
    leadingClass: 'leading-[1.03]',
    trackingClass: 'tracking-[-0.03em]',
    breakBeforeAccent: 'md' as 'never' | 'sm' | 'md',
    // Colors
    colorClass: 'text-[var(--color-2-mood)]',
    accentColorClass: 'text-[#C01E30] dark:text-[#D93848]',
  },

  // 3. DESCRIPTION PARAGRAPH
  description: {
    fallbackText:
      'A student-led community where ideas take shape, possibilities turn into ventures, and students connect with founders and industry leaders to build beyond the classroom.',
    // Size, Typography, Color & Spacing
    typographyClass: 'text-[14.5px] leading-[1.58] sm:text-[1.0625rem] sm:leading-[1.6]',
    maxWidth: '66ch',
    color: 'var(--ink-secondary)',
    marginTopClass: 'mt-3.5 sm:mt-6',
  },

  // 4. CTA BUTTONS ("Explore Live Events", "Sign In to Portal")
  buttons: {
    primaryFallbackLabel: 'Explore Live Events',
    primaryFallbackLink: '/events',
    secondaryFallbackLabel: 'Sign In to Portal',
    secondaryFallbackLink: '/account',
    marginTopClass: 'mt-5 sm:mt-8',
    gapClass: 'gap-2.5 sm:gap-3.5',
  },

  // 5. BOTTOM LOCATION / AFFILIATION STRIP
  bottomStrip: {
    items: [
      '',
    ],
    typographyClass: 'text-xs font-medium sm:text-[13px]',
    maxWidth: '36rem',
    color: 'var(--ink-secondary)',
    dotColor: 'rgba(192, 30, 48, 0.75)',
    marginTopClass: 'mt-5 sm:mt-8',
    paddingTopClass: 'pt-3.5 sm:pt-5',
  },

  // 6. BACKGROUND 3D PHOTO WALL (DriftWall)
  backgroundWall: {
    direction: 'up' as 'up' | 'down',
    overlayLight: '#fafafc',
    overlayDark: '#101011',
    mobile: { columns: 3, tileWidth: 148, tileHeight: 100, gap: 12, radius: 7, tilt: 6, turn: -4, perspective: 1000, depth: 40, speed: 15, variance: 0.25, parallax: 0, lift: 24, fade: 0.4 },
    tablet: { columns: 4, tileWidth: 192, tileHeight: 128, gap: 16, radius: 8, tilt: 10, turn: -8, perspective: 1200, depth: 68, speed: 18, variance: 0.32, parallax: 0.26, lift: 32, fade: 0.36 },
    desktop: { columns: 6, tileWidth: 214, tileHeight: 142, gap: 18, radius: 8, tilt: 13, turn: -11, perspective: 1300, depth: 90, speed: 20, variance: 0.35, parallax: 0.36, lift: 40, fade: 0.32 },
  },
};

export function useHomeViewport() {
  const [viewport, setViewport] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');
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

export function HomeHeroDrift({ initialContent }: { initialContent?: any }) {
  const viewport = useHomeViewport();
  const { isDark } = useTheme();
  const router = useRouter();
  const { introReady } = useMotionSystem();
  const [content, setContent] = useState<any>(initialContent || defaultSiteContent);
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
  const primaryBtn = hero.primaryBtn || {
    label: HERO_CONFIG.buttons.primaryFallbackLabel,
    link: HERO_CONFIG.buttons.primaryFallbackLink,
  };
  const secondaryBtn = hero.secondaryBtn || {
    label: HERO_CONFIG.buttons.secondaryFallbackLabel,
    link: HERO_CONFIG.buttons.secondaryFallbackLink,
  };

  const isStaff = ['director', 'advisor', 'core_team'].includes(role);

  // Dynamic secondary CTA based on authenticated state
  let resolvedSecondaryLabel = secondaryBtn.label || HERO_CONFIG.buttons.secondaryFallbackLabel;
  let resolvedSecondaryLink = secondaryBtn.link || HERO_CONFIG.buttons.secondaryFallbackLink;

  if (user) {
    if (isStaff) {
      resolvedSecondaryLabel = 'Workspace Hub';
      resolvedSecondaryLink = '/workspace';
    } else {
      resolvedSecondaryLabel = fullName ? `${fullName.split(' ')[0]}'s Dashboard` : 'Go to Dashboard';
      resolvedSecondaryLink = '/account/dashboard';
    }
  }

  const wall = viewport === 'mobile'
    ? { ...HERO_CONFIG.backgroundWall.mobile, dim: isDark ? 0.22 : 0.18 }
    : viewport === 'tablet'
      ? { ...HERO_CONFIG.backgroundWall.tablet, dim: isDark ? 0.18 : 0.14 }
      : { ...HERO_CONFIG.backgroundWall.desktop, dim: isDark ? 0.14 : 0.1 };

  const alignItemsClass =
    HERO_CONFIG.container.align === 'left'
      ? 'items-start text-left'
      : HERO_CONFIG.container.align === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const justifyCtaClass =
    HERO_CONFIG.container.align === 'left'
      ? 'justify-start'
      : HERO_CONFIG.container.align === 'right'
        ? 'justify-end'
        : 'justify-center';

  return (
      <section className="home-hero relative isolate overflow-hidden border-b border-[var(--border-hairline)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none"
          style={{
            maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,.45) 4%, black 10%, black 90%, rgba(0,0,0,.45) 96%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,.45) 4%, black 10%, black 90%, rgba(0,0,0,.45) 96%, transparent 100%)',
          }}
        >
          {introReady && <DriftWall
            items={viewport === 'mobile' ? DRIFT_WALL_TILES.slice(0, 9) : DRIFT_WALL_TILES}
            {...wall}
            direction={HERO_CONFIG.backgroundWall.direction}
            overlayColor={isDark ? HERO_CONFIG.backgroundWall.overlayDark : HERO_CONFIG.backgroundWall.overlayLight}
          />}
        </div>
        <div
          aria-hidden="true"
          className="hero-scrim pointer-events-none absolute inset-0"
        />
        <div className={`home-shell relative z-10 flex flex-col ${alignItemsClass} ${HERO_CONFIG.container.paddingClass}`}>
          <div
            className="w-full"
            style={{
              maxWidth: HERO_CONFIG.headline.maxWidth,
            }}
          >
            <KineticHeading
              as="h1"
              text={hero.headline || HERO_CONFIG.headline.fallbackText}
              accentText={hero.headlineAccent || HERO_CONFIG.headline.fallbackAccentText}
              breakBeforeAccent={HERO_CONFIG.headline.breakBeforeAccent}
              replayKey={`home-hero-headline-${hero.headline}-${hero.headlineAccent}`}
              immediate
              style={{ fontSize: HERO_CONFIG.headline.fontSize }}
              className={`${HERO_CONFIG.headline.fontClass} ${HERO_CONFIG.headline.weightClass} ${HERO_CONFIG.headline.leadingClass} ${HERO_CONFIG.headline.trackingClass} ${HERO_CONFIG.headline.colorClass}`}
              accentClassName={HERO_CONFIG.headline.accentColorClass}
            />
          </div>
          <p
            className={`${HERO_CONFIG.container.align === 'center' ? 'mx-auto' : ''} ${HERO_CONFIG.description.marginTopClass} ${HERO_CONFIG.description.typographyClass}`}
            style={{
              maxWidth: HERO_CONFIG.description.maxWidth,
              color: HERO_CONFIG.description.color,
            }}
          >
            {hero.description || HERO_CONFIG.description.fallbackText}
          </p>
          <div className={`${HERO_CONFIG.buttons.marginTopClass} flex flex-wrap items-center ${justifyCtaClass} ${HERO_CONFIG.buttons.gapClass}`}>
            <LiquidButton variant={primaryBtn.variant || 'crimson-solid'} onClick={() => router.push(primaryBtn.link || HERO_CONFIG.buttons.primaryFallbackLink)}>
              <span>{primaryBtn.label || HERO_CONFIG.buttons.primaryFallbackLabel}</span><ArrowRight className="h-4 w-4" />
            </LiquidButton>
            <LiquidButton
              variant={secondaryBtn.variant || 'outline'}
              style={{ backgroundColor: 'var(--surface)' }}
              onClick={() => router.push(resolvedSecondaryLink)}
            >
              {user ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 mr-2 inline-block shrink-0 animate-pulse" aria-hidden="true" />
                  {isStaff ? <Zap className="h-3.5 w-3.5 text-[#C01E30] mr-1.5 shrink-0 inline-block" /> : <LayoutDashboard className="h-3.5 w-3.5 mr-1.5 shrink-0 inline-block opacity-70" />}
                  <span>{resolvedSecondaryLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5 opacity-60 inline-block" />
                </>
              ) : (
                <span>{resolvedSecondaryLabel}</span>
              )}
            </LiquidButton>
          </div>
          <div
            className={`${HERO_CONFIG.bottomStrip.marginTopClass} flex w-full flex-wrap items-center ${justifyCtaClass} gap-x-3 gap-y-1 border-t border-[var(--border-strong)]/70 ${HERO_CONFIG.bottomStrip.paddingTopClass} ${HERO_CONFIG.bottomStrip.typographyClass} sm:gap-x-3.5 sm:gap-y-1.5`}
            style={{
              maxWidth: HERO_CONFIG.bottomStrip.maxWidth,
              color: HERO_CONFIG.bottomStrip.color,
            }}
          >
            {HERO_CONFIG.bottomStrip.items.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-x-3 sm:gap-x-3.5">
                {idx > 0 && (
                  <span aria-hidden="true" style={{ color: HERO_CONFIG.bottomStrip.dotColor }}>·</span>
                )}
                <span>{item}</span>
              </span>
            ))}
          </div>
        </div>
      </section>
  );
}
