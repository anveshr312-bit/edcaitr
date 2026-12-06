'use client';

import Link from 'next/link';
import {
  Award,
  Calendar,
  FileCheck2,
  FolderKanban,
  Home,
  Info,
  Layers,
  LayoutDashboard,
  Mail,
  Ticket,
  UserCircle2,
  Users,
  FileEdit,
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
  let items: MobileNavItem[];

  if (isWorkspaceRoute) {
    if (role === 'director' || role === 'advisor' || role === 'core_team') {
      items = [
        { label: 'Hub', href: '/workspace', icon: LayoutDashboard },
        { label: 'Events', href: '/workspace/events', icon: FolderKanban, matchPrefix: '/workspace/events' },
        { label: 'Calendar', href: '/workspace/calendar', icon: Calendar },
        { label: 'Team', href: '/workspace/team', icon: Users, matchPrefix: '/account/team' },
        { label: 'Profile', href: '/workspace/profile', icon: UserCircle2, matchPrefix: '/workspace/profile' },
      ];
    } else {
      items = [
        { label: 'Portal', href: '/portal', icon: Layers },
        { label: 'Events', href: '/events', icon: Calendar, matchPrefix: '/events' },
        { label: 'Passes', href: '/portal/registrations', icon: Ticket, matchPrefix: '/portal/registrations' },
        { label: 'Certs', href: '/portal/certificates', icon: Award },
        { label: 'Profile', href: isAuthenticated ? '/account/profile' : '/account', icon: UserCircle2 },
      ];
    }
  } else {
    items = [
      { label: 'Home', href: '/', icon: Home },
      { label: 'Events', href: '/events', icon: Calendar, matchPrefix: '/events' },
      { label: 'Core Team', href: '/team', icon: Users, matchPrefix: '/members' },
      { label: 'About', href: '/about', icon: Info },
      { label: 'Contact', href: '/contact', icon: Mail },
    ];
  }

  const isStaffWorkspace =
    isWorkspaceRoute && ['director', 'advisor', 'core_team'].includes(role);

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className={`fixed bottom-0 inset-x-0 z-40 md:hidden pb-[env(safe-area-inset-bottom)] print-hide ${
        isStaffWorkspace
          ? 'rounded-t-[20px] border-t border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8]/95 dark:bg-[#1E1D1B]/95 backdrop-blur-md shadow-[0_-10px_30px_-12px_rgba(20,20,20,0.14)]'
          : 'border-t border-[var(--border-hairline)] bg-[var(--surface)]/95 backdrop-blur-md shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.08)]'
      }`}
    >
      <div
        className="mx-auto grid max-w-md px-2 py-1"
        style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const basePath = item.href.split('?')[0];
          const isWorkspaceHubPath =
            basePath === '/workspace' &&
            (pathname === '/workspace' ||
              pathname.startsWith('/workspace/analytics') ||
              pathname.startsWith('/workspace/journey') ||
              pathname.startsWith('/workspace/contributions'));
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : isWorkspaceHubPath ||
                pathname === basePath ||
                (item.matchPrefix ? pathname.startsWith(item.matchPrefix) : false) ||
                (basePath !== '/workspace' && basePath !== '/portal' && pathname.startsWith(`${basePath}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onNavigate?.(basePath)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 min-h-[52px] text-[10px] font-medium transition-colors touch-manipulation no-underline ${
                isActive
                  ? isStaffWorkspace
                    ? 'text-[#C51E2E] dark:text-[#F28B95] font-semibold'
                    : 'text-[#C01E30] dark:text-[#E67C87] font-semibold'
                  : isStaffWorkspace
                    ? 'text-[#777570] dark:text-[#A39E96] hover:text-[#202020]'
                    : 'text-[var(--text-muted)] hover:text-[var(--color-2-mood)]'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive
                    ? isStaffWorkspace
                      ? 'bg-[#C51E2E]/12'
                      : 'bg-[#C01E30]/10'
                    : ''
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
