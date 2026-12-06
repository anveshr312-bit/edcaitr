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
    if (role === 'director' || role === 'advisor') {
      items = [
        { label: 'Hub', href: '/workspace', icon: LayoutDashboard },
        { label: 'Events', href: '/workspace/events', icon: FolderKanban, matchPrefix: '/workspace/events' },
        { label: 'Calendar', href: '/workspace/calendar', icon: Calendar },
        { label: 'Approvals', href: '/account/applications', icon: FileCheck2 },
        { label: 'Profile', href: '/account/profile', icon: UserCircle2 },
      ];
    } else if (role === 'core_team') {
      items = [
        { label: 'Hub', href: '/workspace', icon: LayoutDashboard },
        { label: 'Events', href: '/workspace/events', icon: FolderKanban, matchPrefix: '/workspace/events' },
        { label: 'Calendar', href: '/workspace/calendar', icon: Calendar },
        { label: 'Drafts', href: '/workspace/events?status=draft', icon: FileEdit },
        { label: 'Profile', href: '/account/profile', icon: UserCircle2 },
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
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-[54px] text-[10px] font-medium transition-colors touch-manipulation ${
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
