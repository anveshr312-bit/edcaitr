'use client';

import Link from 'next/link';
import {
  Award,
  Calendar,
  FolderKanban,
  Home,
  Info,
  Layers,
  LayoutDashboard,
  Mail,
  QrCode,
  Ticket,
  UserCircle2,
  Users,
} from 'lucide-react';

interface MobileNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  matchPrefix?: string;
}

interface MobileBottomNavProps {
  pathname: string;
  isWorkspaceRoute: boolean;
  role: string;
  isAuthenticated: boolean;
  onNavigate?: (href: string) => void;
}

export function MobileBottomNav({
  pathname,
  isWorkspaceRoute,
  role,
  isAuthenticated,
  onNavigate,
}: MobileBottomNavProps) {
  const isStaffWorkspace =
    isWorkspaceRoute && ['director', 'advisor', 'core_team'].includes(role);

  // Staff Workspace uses the floating detached glass dock + detached Scan QR FAB (matches mobile reference)
  if (isStaffWorkspace) {
    const dockItems: MobileNavItem[] = [
      { label: 'Hub', href: '/workspace', icon: LayoutDashboard },
      { label: 'Events', href: '/workspace/events', icon: FolderKanban, matchPrefix: '/workspace/events' },
      { label: 'Calendar', href: '/workspace/calendar', icon: Calendar },
      { label: 'Anchors', href: '/workspace/team', icon: Users, matchPrefix: '/account/team' },
      { label: 'Profile', href: '/workspace/profile', icon: UserCircle2, matchPrefix: '/workspace/profile' },
    ];

    const onScannerRoute =
      pathname === '/workspace/checkin' || pathname.endsWith('/checkin');

    return (
      <div className="fixed bottom-3.5 inset-x-3.5 z-40 md:hidden flex items-center gap-2.5 pb-[env(safe-area-inset-bottom)] print-hide pointer-events-none">
        <nav
          aria-label="Workspace mobile navigation"
          className="pointer-events-auto flex-1 grid grid-cols-5 items-center rounded-full border border-black/[0.07] dark:border-white/[0.1] bg-[#FCFBF8]/90 dark:bg-[#1E1D1B]/90 backdrop-blur-xl px-2 py-1.5 shadow-[0_14px_38px_-10px_rgba(20,20,20,0.22)]"
        >
          {dockItems.map((item) => {
            const Icon = item.icon;
            const isWorkspaceHubPath =
              item.href === '/workspace' &&
              (pathname === '/workspace' ||
                pathname.startsWith('/workspace/analytics') ||
                pathname.startsWith('/workspace/journey') ||
                pathname.startsWith('/workspace/contributions'));
            const isActive =
              isWorkspaceHubPath ||
              pathname === item.href ||
              (item.matchPrefix ? pathname.startsWith(item.matchPrefix) : false) ||
              (item.href !== '/workspace' && pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onClick={() => onNavigate?.(item.href)}
                aria-label={item.label}
                title={item.label}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-full no-underline transition-all touch-manipulation ${
                  isActive
                    ? 'text-[#202020] dark:text-[#FCFBF8]'
                    : 'text-[#777570] dark:text-[#A39E96]'
                }`}
              >
                <span
                  className={`flex h-8 w-10 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? 'bg-[#EAE7E0] dark:bg-[#2F2D29] text-[#C51E2E]'
                      : 'hover:bg-black/[0.04]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.1 : 1.7} />
                </span>
                <span className="text-[9px] font-medium leading-none tracking-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Detached Floating Quick Action Button (Scan QR) matching reference bottom-right glow orb */}
        <Link
          href="/workspace/checkin"
          prefetch
          onClick={() => onNavigate?.('/workspace/checkin')}
          aria-label="Open QR Gate Scanner"
          title="Scan QR Pass"
          className={`pointer-events-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white no-underline transition-transform active:scale-95 ${
            onScannerRoute
              ? 'bg-[#242424] shadow-[0_10px_28px_-6px_rgba(32,32,32,0.65)] ring-2 ring-[#C51E2E]'
              : 'bg-gradient-to-br from-[#C51E2E] via-[#D93444] to-[#E95B69] shadow-[0_12px_28px_-6px_rgba(197,30,46,0.6)]'
          }`}
        >
          <QrCode className="h-5 w-5" strokeWidth={2} />
        </Link>
      </div>
    );
  }

  // Public & Participant mobile bottom navigation
  const items: MobileNavItem[] = isWorkspaceRoute
    ? [
        { label: 'Portal', href: '/portal', icon: Layers },
        { label: 'Events', href: '/events', icon: Calendar, matchPrefix: '/events' },
        { label: 'Passes', href: '/portal/registrations', icon: Ticket, matchPrefix: '/portal/registrations' },
        { label: 'Certs', href: '/portal/certificates', icon: Award },
        { label: 'Profile', href: isAuthenticated ? '/account/profile' : '/account', icon: UserCircle2 },
      ]
    : [
        { label: 'Home', href: '/', icon: Home },
        { label: 'Events', href: '/events', icon: Calendar, matchPrefix: '/events' },
        { label: 'Core Team', href: '/team', icon: Users, matchPrefix: '/members' },
        { label: 'About', href: '/about', icon: Info },
        { label: 'Contact', href: '/contact', icon: Mail },
      ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-[var(--border-hairline)] bg-[var(--surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.08)] print-hide"
    >
      <div
        className="mx-auto grid max-w-md px-1"
        style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const basePath = item.href.split('?')[0];
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === basePath ||
                (item.matchPrefix ? pathname.startsWith(item.matchPrefix) : false) ||
                (basePath !== '/portal' && pathname.startsWith(`${basePath}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={() => onNavigate?.(basePath)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-[54px] text-[10px] font-medium transition-colors touch-manipulation no-underline ${
                isActive
                  ? 'text-[#C01E30] dark:text-[#E67C87] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2px] w-7 rounded-full bg-[#C01E30]"
                />
              )}
              <span
                className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[#C01E30]/10' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.1 : 1.75} />
              </span>
              <span className="truncate max-w-full leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
