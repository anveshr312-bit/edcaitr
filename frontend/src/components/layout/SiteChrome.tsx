'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { ArrowRight, ArrowUpRight, Globe, LayoutDashboard, Mail, Search, X } from 'lucide-react';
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
  invalidateNotificationsCache,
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

  const [indoreTime, setIndoreTime] = useState<string>('');

  useEffect(() => {
    const formatIst = () => {
      try {
        setIndoreTime(
          new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }).format(new Date())
        );
      } catch {
        setIndoreTime('');
      }
    };
    formatIst();
    const id = window.setInterval(formatIst, 30000);
    return () => window.clearInterval(id);
  }, []);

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
      invalidateNotificationsCache();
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
      <header className={`sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--surface)] transition-colors ${pathname.includes('/checkin') ? 'hidden' : ''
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

            {/* Account / Portal Button */}
            {user ? (
              <Link
                href={isStaffUser ? '/account/profile' : '/portal'}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--color-2-mood)] hover:border-[var(--border-strong)] transition-colors"
                title={user.email ? `Signed in as ${user.email}` : 'My Account'}
              >
                <span className="max-w-[80px] sm:max-w-[110px] truncate">
                  {fullName ? fullName.split(' ')[0] : isStaffUser ? 'Profile' : 'My Portal'}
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

      {/* Main Content (avoid forced key={pathname} full-subtree teardown inside workspace/portal routes) */}
      <main className="relative z-10 min-h-[68vh] flex-1">
        <div className={isWorkspaceRoute ? 'min-w-0' : 'page-swipe-in'}>
          {children}
        </div>
      </main>

      {/* Footer (Excluded from authenticated workspace routes) */}
      {!isWorkspaceArea && (
      <footer className="relative z-10 mt-14 px-3 pb-24 sm:mt-20 sm:px-6 md:pb-6 lg:px-8">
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
            className="relative mx-auto max-w-[1440px] overflow-hidden border border-white/10 text-center shadow-2xl"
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
          <div className="mx-auto w-full max-w-[1440px]">
            <div className="relative overflow-hidden rounded-[24px] border border-black/[0.06] bg-[#F3F3F5] text-[#111318] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#15161A] dark:text-[#F4F5F7] sm:rounded-[36px] lg:rounded-[44px]">
              {/* Top Minimal 4-Column Editorial Grid */}
              <div className="relative z-10 grid grid-cols-2 gap-x-5 gap-y-7 px-5 pt-6 sm:px-10 sm:pt-10 lg:grid-cols-[1.35fr_0.65fr_1.15fr_1fr] lg:gap-8 lg:px-14 lg:pt-12">
                {/* Column 1: Identity Statement */}
                <div className="col-span-2 flex items-center gap-3.5 lg:col-span-1">
                  <Link href="/" aria-label="EDC Acropolis Home" className="shrink-0">
                    <FooterParticleLogo className="h-auto w-9 sm:w-11" />
                  </Link>
                  <div className="min-w-0">
                    <Link href="/" aria-label="Entrepreneurship Development Cell" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/edc-wordmark.png"
                        alt="Entrepreneurship Development Cell"
                        className="h-9 w-auto max-w-[220px] object-contain object-left dark:invert sm:h-10"
                      />
                    </Link>
                    <p className="m-0 mt-1 text-xs text-[#6B6E76] dark:text-white/55">
                      Acropolis Group of Institutions, Indore
                    </p>
                  </div>
                </div>

                {/* Column 2: Explore */}
                <div className="min-w-0">
                  <p className="m-0 mb-2.5 text-xs font-medium text-[#6B6E76] dark:text-white/50 sm:mb-3">
                    Explore
                  </p>
                  <nav aria-label="Footer navigation" className="flex flex-col items-start gap-1.5 text-[13px] font-medium">
                    <Link href="/events" className="text-[#111318] transition-colors hover:text-[#C01E30] dark:text-[#ECEEF2] dark:hover:text-[#FB7185]">
                      Events
                    </Link>
                    <Link href="/team" className="text-[#111318] transition-colors hover:text-[#C01E30] dark:text-[#ECEEF2] dark:hover:text-[#FB7185]">
                      Core Team
                    </Link>
                    <Link href="/about" className="text-[#111318] transition-colors hover:text-[#C01E30] dark:text-[#ECEEF2] dark:hover:text-[#FB7185]">
                      About
                    </Link>
                    <Link href="/#summit" className="text-[#111318] transition-colors hover:text-[#C01E30] dark:text-[#ECEEF2] dark:hover:text-[#FB7185]">
                      E-Summit 2026
                    </Link>
                    <Link href="/workspace" className="text-[#111318] transition-colors hover:text-[#C01E30] dark:text-[#ECEEF2] dark:hover:text-[#FB7185]">
                      Workspace
                    </Link>
                  </nav>
                </div>

                {/* Column 3: Connect Social Pill Chips */}
                <div className="min-w-0">
                  <p className="m-0 mb-2.5 text-xs font-medium text-[#6B6E76] dark:text-white/50 sm:mb-3">
                    Connect
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={siteContent?.footer?.instagram || 'https://instagram.com/edc_acropolis'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111318] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#C01E30]/35 hover:text-[#C01E30] dark:border-white/10 dark:bg-[#1E2026] dark:text-[#F1F0ED] dark:hover:border-[#FB7185]/40"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#C01E30] dark:text-[#FB7185]" aria-hidden="true">
                        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                      </svg>
                      <span>@edc_acropolis</span>
                    </a>
                    <a
                      href="https://www.linkedin.com/company/edc-acropolis"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111318] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#C01E30]/35 hover:text-[#C01E30] dark:border-white/10 dark:bg-[#1E2026] dark:text-[#F1F0ED] dark:hover:border-[#FB7185]/40"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-[#0A66C2] dark:text-[#60A5FA]" aria-hidden="true">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                      </svg>
                      <span>EDC Acropolis</span>
                    </a>
                    <a
                      href={`mailto:${siteContent?.footer?.email || 'edc@acropolis.in'}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111318] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#C01E30]/35 hover:text-[#C01E30] dark:border-white/10 dark:bg-[#1E2026] dark:text-[#F1F0ED] dark:hover:border-[#FB7185]/40"
                    >
                      <Mail className="h-3 w-3 shrink-0 text-[#55565A] dark:text-white/70" aria-hidden="true" />
                      <span>{siteContent?.footer?.email || 'edc@acropolis.in'}</span>
                    </a>
                  </div>
                </div>

                {/* Column 4: Bold Dual Action Links */}
                <div className="col-span-2 grid grid-cols-2 gap-4 sm:gap-6 lg:col-span-1 lg:grid-cols-1 lg:gap-4">
                  <Link href="/contact" className="group block focus-visible:outline-none">
                    <span className="inline-flex items-center gap-2 text-[15px] font-medium text-[#C01E30] dark:text-[#FB7185] sm:text-base">
                      <span>Partner With Us</span>
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#C01E30] text-white transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:bg-[#E11D48] sm:h-6 sm:w-6">
                        <ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#6B6E76] dark:text-white/55 sm:text-xs">
                      Let&apos;s build something together
                    </span>
                  </Link>

                  <Link href="/events" className="group block focus-visible:outline-none">
                    <span className="inline-flex items-center gap-2 text-[15px] font-medium text-[#111318] dark:text-white sm:text-base">
                      <span>Explore Events</span>
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#111318] text-white transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:bg-white dark:text-[#111318] sm:h-6 sm:w-6">
                        <ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#6B6E76] dark:text-white/55 sm:text-xs">
                      Summits, PitchBiz &amp; workshops
                    </span>
                  </Link>
                </div>
              </div>

              {/* Monumental Edge-to-Edge Hover Wordmark Bleeding at Bottom Edge */}
              <div className="relative z-10 mt-6 sm:mt-8">
                <FooterHoverShowcase bleedBottom />
              </div>
            </div>

            {/* Clean External Meta Strip Outside Rounded Card */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-1.5 text-[11px] text-[#6B6E76] dark:text-white/50 sm:mt-4 sm:px-2 sm:text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="tabular-nums">© 2026 EDC Acropolis</span>
                <span aria-hidden="true" className="opacity-40">·</span>
                <Link
                  href="/developer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-[#111318] dark:hover:text-white"
                >
                  <span>Meet the Developer</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span>Manglia Square, Indore</span>
                {indoreTime && (
                  <>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <span>{indoreTime} IST</span>
                  </>
                )}
              </div>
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
