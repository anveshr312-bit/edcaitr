'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { ArrowRight, ArrowUpRight, Globe, LayoutDashboard, Search, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { createClient } from '../../lib/supabase/client';
import { EdcLogo } from '../ui/Primitives';
import { FooterParticleLogo } from '../ui/FooterParticleLogo';
import { FooterHoverShowcase } from '../ui/FooterHoverShowcase';
import { GooeyNav, type GooeyNavItem } from '../ui/GooeyNav';
import { ThemeToggleButton } from '../ui/ThemeToggle';
import { GooeySearch, type SearchResultItem } from '../ui/GooeySearch';
import { NotificationsDrawer } from '../ui/NotificationsDrawer';
import { MobileBottomNav } from './MobileBottomNav';
import defaultSiteContent from '../../data/siteContent.json';
import {
  fetchAuthMeCached,
  fetchSiteContentCached,
  invalidateAuthMeCache,
} from '../../lib/clientCache';

const PUBLIC_NAV_ITEMS: GooeyNavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Events', href: '/events' },
  { label: 'Core Team', href: '/team' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

const DIRECTOR_NAV_ITEMS: GooeyNavItem[] = [
  { label: 'Hub', href: '/workspace' },
  { label: 'Events', href: '/workspace/events' },
  { label: 'Calendar', href: '/workspace/calendar' },
  { label: 'Approvals', href: '/account/applications' },
];

const ADVISOR_NAV_ITEMS: GooeyNavItem[] = [
  { label: 'Hub', href: '/workspace' },
  { label: 'Events', href: '/workspace/events' },
  { label: 'Calendar', href: '/workspace/calendar' },
  { label: 'Approvals', href: '/account/applications' },
];

const CORE_TEAM_NAV_ITEMS: GooeyNavItem[] = [
  { label: 'Hub', href: '/workspace' },
  { label: 'Events', href: '/workspace/events' },
  { label: 'Calendar', href: '/workspace/calendar' },
  { label: 'Profile', href: '/workspace/profile' },
];

const PARTICIPANT_NAV_ITEMS: GooeyNavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Events', href: '/events' },
  { label: 'My Passes', href: '/portal/registrations' },
  { label: 'Certificates', href: '/portal/certificates' },
];

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [role, setRole] = useState<string>('participant');
  const [fullName, setFullName] = useState<string>('');
  const [siteContent, setSiteContent] = useState<any>(defaultSiteContent);
  const [navPendingHref, setNavPendingHref] = useState<string | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');

  useEffect(() => {
    setNavPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!navPendingHref) return;
    const timer = window.setTimeout(() => {
      // Fallback hard navigation only if App Router stalled on a dynamic route
      if (window.location.pathname !== navPendingHref) {
        window.location.assign(navPendingHref);
      } else {
        setNavPendingHref(null);
      }
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [navPendingHref]);

  const isStaffUser = ['director', 'advisor', 'core_team'].includes(role);

  const isWorkspaceRoute = useMemo(() => {
    return (
      pathname.startsWith('/workspace') ||
      pathname.startsWith('/account') ||
      pathname.startsWith('/portal')
    );
  }, [pathname]);

  const isWorkspaceArea =
    pathname.startsWith('/workspace') ||
    pathname === '/account/team' ||
    pathname === '/account/applications' ||
    (isStaffUser && pathname.startsWith('/account/profile'));
  const isUnifiedWorkspaceShell = isWorkspaceArea;

  useEffect(() => {
    let active = true;

    const syncAuth = async (force = false) => {
      const data = await fetchAuthMeCached(force);
      if (!active) return;
      setUser(data.user);
      setRole(data.role);
      setFullName(data.profile?.full_name ?? '');
    };

    void syncAuth();

    void fetchSiteContentCached().then((data) => {
      if (active && data) setSiteContent((prev: any) => ({ ...prev, ...data }));
    });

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

  // Pick contextual nav items based on user role and workspace location
  const activeNavItems = useMemo(() => {
    const navConfig = siteContent?.navigation || {};
    const visibility = siteContent?.sectionVisibility || {};

    let items = PUBLIC_NAV_ITEMS;

    if (!user) {
      if (Array.isArray(navConfig.customPublicItems) && navConfig.customPublicItems.length > 0) {
        items = navConfig.customPublicItems;
      }
    } else if (isWorkspaceRoute) {
      items =
        role === 'director'
          ? DIRECTOR_NAV_ITEMS
          : role === 'advisor'
            ? ADVISOR_NAV_ITEMS
            : role === 'core_team'
              ? CORE_TEAM_NAV_ITEMS
              : PUBLIC_NAV_ITEMS;
    } else {
      if (Array.isArray(navConfig.customPublicItems) && navConfig.customPublicItems.length > 0) {
        items = navConfig.customPublicItems;
      }
    }

    // Filter based on section visibility & navigation settings
    if (navConfig.hideEventsDesk || visibility.eventsDesk === false) {
      items = items.filter((item) => item.label !== 'Events Desk' && item.href !== '/workspace/events');
    }
    if (navConfig.hideWorkspace || visibility.workspace === false) {
      items = items.filter((item) => item.label !== 'Workspace' && item.href !== '/workspace');
    }
    if (navConfig.hideCalendar || visibility.calendar === false) {
      items = items.filter((item) => item.label !== 'Calendar' && item.href !== '/workspace/calendar');
    }
    if (navConfig.hideTeam || visibility.team === false) {
      items = items.filter((item) => item.label !== 'EDC Anchors' && item.label !== 'Anchors' && item.label !== 'EDC Core Team' && item.label !== 'Core Team' && item.href !== '/team');
    }
    if (navConfig.hideAbout || visibility.about === false) {
      items = items.filter((item) => item.label !== 'About' && item.href !== '/about');
    }
    if (navConfig.hideContact || visibility.contact === false) {
      items = items.filter((item) => item.label !== 'Contact' && item.href !== '/contact');
    }
    if (navConfig.hideEvents || visibility.events === false) {
      items = items.filter((item) => item.href !== '/events');
    }

    return items;
  }, [user, role, isWorkspaceRoute, siteContent]);

  // Proactively prefetch active navigation routes so clicks glide instantly without skeleton walls
  useEffect(() => {
    activeNavItems.forEach((item) => {
      if (item.href) router.prefetch(item.href);
    });
  }, [activeNavItems, router]);

  const activeIndex = useMemo(() => {
    // 1. Exact match first
    const exact = activeNavItems.findIndex((item) => item.href === pathname);
    if (exact !== -1) return exact;

    // 2. Longest matching path prefix for nested routes
    let bestIdx = -1;
    let longestMatch = 0;
    activeNavItems.forEach((item, idx) => {
      if (item.href && item.href !== '/') {
        if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
          if (item.href.length > longestMatch) {
            longestMatch = item.href.length;
            bestIdx = idx;
          }
        }
      }
    });

    if (bestIdx !== -1) return bestIdx;
    if (pathname === '/' && activeNavItems.some((i) => i.href === '/')) return 0;
    return 0;
  }, [activeNavItems, pathname]);

  const searchItems: SearchResultItem[] = [
    { id: '1', title: 'PitchBiz 5.0 Conclave', category: 'Events', url: '/events' },
    { id: '2', title: 'E-Summit (Most Awaited Event)', category: 'Events', url: '/#summit' },
    { id: '3', title: 'EDC Core Team & Advisors', category: 'Directory', url: '/team' },
    { id: '4', title: 'AIIH Incubation Hub', category: 'Incubation', url: '/about' },
    { id: '5', title: 'Contact & Official Desks', category: 'Contact', url: '/contact' },
    { id: '6', title: 'Kriyeta National Hackathon', category: 'Events', url: '/events' },
  ];

  if (pathname === '/developer' || pathname.startsWith('/developer/')) {
    return <>{children}</>;
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[var(--color-1-mood)] text-[var(--color-2-mood)] transition-colors duration-200">
      {/* Staff Public Website Awareness Banner */}
      {isStaffUser && !isWorkspaceRoute && (
        <div className="relative z-50 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-1.5 text-center text-xs text-[var(--text-secondary)] flex items-center justify-center gap-2 font-medium">
          <span>Signed in as <strong className="capitalize text-[var(--color-2-mood)]">{role.replace('_', ' ')}</strong></span>
          <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
          <Link href="/workspace" className="inline-flex items-center gap-1 font-semibold text-[#C01E30] dark:text-[#E67C87] hover:underline">
            <span>Workspace Hub</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      {/* Editorial Header (Hidden on unified workspace dashboard routes which provide their own single topbar) */}
      {!isUnifiedWorkspaceShell && (
      <header className={`sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--surface)] transition-colors ${pathname.includes('/checkin') ? 'hidden sm:block' : ''
        }`}>
        {navPendingHref && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C01E30]/20 overflow-hidden"
          >
            <div className="h-full w-1/2 bg-[#C01E30] animate-pulse" />
          </div>
        )}
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-2 px-3 sm:px-6 md:h-[68px] md:gap-4">
          {/* Logo */}
          <Link
            href="/"
            className="flex shrink-0 items-center rounded-lg focus-visible:outline-2"
            aria-label="EDC Acropolis Home"
          >
            <EdcLogo variant="auto" className="h-7 w-auto sm:h-9 md:h-10" />
          </Link>

          {/* Dynamic Contextual Navigation - Desktop Only (Mobile uses persistent bottom bar) */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center justify-center overflow-visible [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <GooeyNav
              items={activeNavItems}
              activeIndex={activeIndex}
              onChange={(_, item) => {
                if (item.href && item.href !== pathname) {
                  setNavPendingHref(item.href);
                }
              }}
              theme={theme}
              color="#C01E30"
              activeTextColor="#ffffff"
              colors={
                theme === 'dark'
                  ? ['#C01E30', '#D4283B', '#9E1625']
                  : ['#C01E30', '#E11D48', '#9E1625']
              }
              size="sm"
              frame
              particleCount={12}
              spread={40}
              animationTime={500}
              timeVariance={200}
              gooeyness={0.5}
              wobble={0.4}
              hoverEffect
            />
          </nav>

          {/* Actions: Search, Notifications, Switcher & Profile */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {/* Gooey search input (Desktop/Tablet) + Compact Toggle (Mobile) */}
            <div className="relative shrink-0 z-10 hidden sm:block">
              <GooeySearch
                items={searchItems}
                placeholder="Search..."
                buttonLabel="Search"
                onSelect={(item) => {
                  if (typeof item === 'object' && item.url) {
                    router.push(item.url);
                  }
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="sm:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0 text-[var(--color-2-mood)] cursor-pointer shrink-0"
              aria-label="Toggle quick search"
            >
              {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            {/* Notification & Announcement Drawer */}
            <div className="relative shrink-0 z-20">
              <NotificationsDrawer />
            </div>

            {/* Public Website vs Workspace Switcher for Staff */}
            {isStaffUser && (
              <>
                {isWorkspaceRoute ? (
                  <Link
                    href="/"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 sm:px-3 text-xs font-medium text-[var(--color-2-mood)] hover:border-[var(--border-strong)] transition-colors"
                    title="View the public website"
                  >
                    <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                    <span className="hidden sm:inline">Public Site</span>
                    <span className="sm:hidden">Site</span>
                    <ArrowUpRight className="h-3 w-3 opacity-60 hidden sm:inline" strokeWidth={1.5} />
                  </Link>
                ) : (
                  <Link
                    href="/workspace"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 sm:px-3 text-xs font-medium text-[var(--color-2-mood)] hover:border-[#C01E30] hover:text-[#C01E30] transition-colors"
                    title="Switch to Workspace Hub"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-[#C01E30]" strokeWidth={1.5} />
                    <span className="hidden sm:inline">Workspace</span>
                    <span className="sm:hidden">Hub</span>
                  </Link>
                )}
              </>
            )}

            {/* Dashboard / Auth Button */}
            {user ? (
              <Link
                href="/account/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--color-2-mood)] hover:border-[var(--border-strong)] transition-colors"
                title={user.email ? `Signed in as ${user.email}` : 'My Account'}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                <span className="max-w-[80px] sm:max-w-[110px] truncate">
                  {fullName ? fullName.split(' ')[0] : 'Dashboard'}
                </span>
              </Link>
            ) : (
              <Link
                href="/account"
                className="inline-flex h-8 items-center rounded-lg bg-[#C01E30] px-3.5 text-xs font-medium text-white hover:bg-[#9E1625] transition-colors"
              >
                Sign in
              </Link>
            )}

            {/* Theme Toggle */}
            <ThemeToggleButton variant="circle" start="top-right" blur={false} />
          </div>
        </div>
        {/* Mobile Quick Search Dropdown */}
        {mobileSearchOpen && (
          <div className="sm:hidden border-t border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={mobileSearchQuery}
                onChange={(e) => setMobileSearchQuery(e.target.value)}
                placeholder="Search events, core team, desks…"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searchItems
                .filter(
                  (it) =>
                    !mobileSearchQuery.trim() ||
                    it.title.toLowerCase().includes(mobileSearchQuery.trim().toLowerCase()) ||
                    it.category.toLowerCase().includes(mobileSearchQuery.trim().toLowerCase())
                )
                .slice(0, 4)
                .map((it) => (
                  <Link
                    key={it.id}
                    href={it.url}
                    onClick={() => setMobileSearchOpen(false)}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-2-mood)]"
                  >
                    {it.title}
                  </Link>
                ))}
            </div>
          </div>
        )}
      </header>
      )}

      {/* Main Content with fast horizontal swipe transition */}
      <main className="relative z-10 min-h-[68vh] flex-1">
        <div key={pathname} className="page-swipe-in">
          {children}
        </div>
      </main>

      {/* Footer (Excluded from authenticated workspace routes) */}
      {!isWorkspaceArea && (
      <footer className="relative z-10 mt-16 px-3 pb-24 sm:mt-24 sm:px-6 md:pb-7">
        {siteContent?.footer?.customPoster?.enabled ? (
          /* USER-DESIGNED GRAPHIC POSTER FOOTER */
          <div
            style={{
              backgroundColor: siteContent.footer.customPoster.bgColor || '#121316',
              color: siteContent.footer.customPoster.textColor || '#ffffff',
              borderRadius: siteContent.footer.customPoster.borderRadius ?? 34,
              padding: `${siteContent.footer.customPoster.paddingY ?? 56}px 24px`,
              backgroundImage: siteContent.footer.customPoster.posterImage ? `url(${siteContent.footer.customPoster.posterImage})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            className="relative mx-auto max-w-[1240px] overflow-hidden border border-white/10 text-center shadow-2xl"
          >
            <div
              style={{
                backgroundColor: siteContent.footer.customPoster.overlayColor || '#000000',
                opacity: siteContent.footer.customPoster.overlayOpacity ?? 0.65,
              }}
              className="absolute inset-0 pointer-events-none"
            />
            <div className="relative z-10 max-w-3xl mx-auto space-y-4">
              {siteContent.footer.customPoster.badge && (
                <span
                  style={{
                    borderColor: `${siteContent.footer.customPoster.accentColor || '#C01E30'}60`,
                    color: siteContent.footer.customPoster.accentColor || '#C01E30',
                  }}
                  className="inline-block px-3.5 py-1 rounded-full text-xs font-semibold bg-black/60 border backdrop-blur-md"
                >
                  {siteContent.footer.customPoster.badge}
                </span>
              )}
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                {siteContent.footer.customPoster.headline || 'EDC Acropolis · Indore'}
              </h2>
              <p className="text-sm sm:text-base opacity-85 max-w-xl mx-auto leading-relaxed">
                {siteContent.footer.customPoster.subline || 'Where student founders take flight.'}
              </p>
              {siteContent.footer.customPoster.ctaText && (
                <div className="pt-2">
                  <Link
                    href={siteContent.footer.customPoster.ctaLink || '/events'}
                    style={{ backgroundColor: siteContent.footer.customPoster.accentColor || '#C01E30' }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-bold text-white shadow-lg hover:opacity-90 transition-all"
                  >
                    <span>{siteContent.footer.customPoster.ctaText}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
              <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between text-xs text-white/70 gap-3">
                <span>{siteContent.footer?.address || 'Acropolis Group of Institutions, Indore'}</span>
                <div className="flex items-center gap-4">
                  <a href={siteContent.footer?.instagram || 'https://instagram.com/edc_acropolis'} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                    Instagram ↗
                  </a>
                  <a href="https://www.linkedin.com/company/edc-acropolis" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                    LinkedIn ↗
                  </a>
                  {siteContent.footer?.email && (
                    <a href={`mailto:${siteContent.footer.email}`} className="hover:text-white transition-colors">
                      {siteContent.footer.email}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-t-[34px] rounded-b-[20px] border border-black/[0.08] bg-[#F5F5F8] text-[#111318] shadow-[0_-10px_40px_-24px_rgba(17,19,24,0.12)] transition-colors duration-200 dark:border-[#303032] dark:bg-[#121316] dark:text-[#F4F5F7] dark:shadow-none sm:rounded-t-[48px]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] opacity-[0.045] dark:opacity-[0.07]"
            >
              <svg
                viewBox="0 0 1240 420"
                fill="none"
                preserveAspectRatio="xMidYMid slice"
                className="h-full w-full"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M-40 90 C 90 140, 140 280, 260 260 C 380 240, 410 70, 560 95 C 710 120, 740 310, 910 295 C 1060 282, 1140 120, 1290 165"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
                <path
                  d="M-60 210 C 60 170, 170 360, 320 340 C 470 320, 510 160, 680 185 C 850 210, 890 385, 1080 350 C 1180 332, 1230 240, 1300 250"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
              </svg>
            </div>
            <div className="relative z-10 px-4 pt-5 pb-4 sm:px-10 sm:pt-8 sm:pb-6 lg:px-14">
              {/* Compact Brand Crest Header & Primary CTA */}
              <div className="flex flex-row items-center justify-between gap-2.5 border-b border-black/[0.08] pb-4 text-left dark:border-white/10 sm:gap-4 sm:pb-5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
                  <Link href="/" aria-label="EDC Acropolis Home" className="shrink-0 overflow-visible rounded-xl p-0.5 sm:p-1">
                    <FooterParticleLogo className="h-auto w-10 sm:w-14" />
                  </Link>
                  <div className="min-w-0">
                    <p className="font-display m-0 truncate text-sm font-semibold leading-tight tracking-tight text-[#111318] dark:text-white sm:text-xl">
                      EDC Acropolis
                    </p>
                    <p className="m-0 mt-0.5 truncate text-[11px] font-medium text-[#55565A] dark:text-white/75 sm:text-sm">
                      Acropolis Group of Institutions, Indore
                    </p>
                    <p className="m-0 mt-0.5 hidden font-serif text-xs italic tracking-wide text-[#6B6E76] dark:text-white/60 sm:block sm:text-[13px]">
                      Where student founders take flight
                    </p>
                  </div>
                </div>
                <Link
                  href="/events"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#C01E30] py-1.5 pl-3 pr-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#9E1625] sm:gap-2.5 sm:py-2 sm:pl-4 sm:pr-2 sm:text-xs"
                >
                  <span>Events</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/20 sm:h-6 sm:w-6">
                    <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </span>
                </Link>
              </div>

              {/* Balanced Campus Contact & Social Connect Compact Grid */}
              <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:mt-6 sm:gap-6">
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-xs font-semibold tracking-wide text-[#111318] dark:text-white sm:text-sm">Contact</h3>
                  <p className="text-[11px] leading-snug text-[#55565A] dark:text-white/70 sm:text-xs sm:leading-relaxed">
                    {siteContent?.footer?.address || 'Bypass Road, Manglia Square, Indore, MP 453771'}
                  </p>
                  <p className="pt-0.5 text-[11px] sm:text-xs">
                    <a
                      href={`mailto:${siteContent?.footer?.email || 'edc@acropolis.in'}`}
                      className="break-all text-[#111318] underline underline-offset-4 transition-colors hover:text-[#C01E30] dark:text-white/90 dark:hover:text-[#F87171]"
                    >
                      {siteContent?.footer?.email || 'edc@acropolis.in'}
                    </a>
                  </p>
                </div>

                <div className="min-w-0 space-y-1.5 text-right">
                  <h3 className="font-display text-xs font-semibold tracking-wide text-[#111318] dark:text-white sm:text-sm">Connect</h3>
                  <div className="grid grid-cols-1 gap-1.5 text-[11px] sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-5 sm:gap-y-2 sm:text-xs">
                    <a
                      href={siteContent?.footer?.instagram || 'https://instagram.com/edc_acropolis'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-end gap-1 text-[#343435] transition-colors hover:text-[#111318] dark:text-white/85 dark:hover:text-white"
                    >
                      Instagram <ArrowUpRight className="h-3 w-3 text-[#C01E30] dark:text-[#FB7185] sm:h-3.5 sm:w-3.5" />
                    </a>
                    <a
                      href="https://www.linkedin.com/company/edc-acropolis"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-end gap-1 text-[#343435] transition-colors hover:text-[#111318] dark:text-white/85 dark:hover:text-white"
                    >
                      LinkedIn <ArrowUpRight className="h-3 w-3 text-[#C01E30] dark:text-[#FB7185] sm:h-3.5 sm:w-3.5" />
                    </a>
                    <Link
                      href="/#summit"
                      className="inline-flex items-center justify-end gap-1 text-[#343435] transition-colors hover:text-[#111318] dark:text-white/85 dark:hover:text-white"
                    >
                      E-Summit 2026 <ArrowUpRight className="h-3 w-3 text-[#C01E30] dark:text-[#FB7185] sm:h-3.5 sm:w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Clean Bottom Utility & Copyright Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] pt-3.5 dark:border-white/10 sm:mt-6 sm:pt-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[11px] text-[#55565A] tabular-nums dark:text-white/60 sm:text-xs">© 2026 EDC Acropolis</span>
                  <span aria-hidden="true" className="text-black/20 dark:text-white/20">·</span>
                  <Link
                    href="/developer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#55565A] transition-colors hover:text-[#C01E30] dark:text-white/65 dark:hover:text-[#FB7185] sm:text-xs"
                  >
                    <span>Meet the Developer</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="inline-flex items-center gap-x-3 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#111318] dark:border-[#303032] dark:bg-[#202022] dark:text-[#F1F0ED] sm:gap-x-4 sm:px-3.5 sm:py-2 sm:text-xs [&_a]:text-[#111318] dark:[&_a]:text-[#F1F0ED] [&_a:hover]:underline">
                  <Link href="/team">Core Team</Link>
                  <Link href="/contact">Contact</Link>
                  <Link href="/workspace">Workspace</Link>
                </div>
              </div>
            </div>

            {/* Monumental Flush-Bottom Hover Wordmark Showcase */}
            <div className="relative z-10 border-t border-black/[0.08] px-2 pt-3 dark:border-white/10 sm:px-5 sm:pt-5">
              <FooterHoverShowcase bleedBottom />
            </div>
          </div>
        )}
      </footer>
      )}
      {/* Persistent Mobile Bottom Navigation */}
      {!pathname.includes('/checkin') && (
        <MobileBottomNav
          pathname={pathname}
          isWorkspaceRoute={isWorkspaceRoute}
          role={role}
          isAuthenticated={Boolean(user)}
          onNavigate={(href) => {
            if (href && href !== pathname) {
              setNavPendingHref(href);
            }
          }}
        />
      )}
    </div>
  );
}
