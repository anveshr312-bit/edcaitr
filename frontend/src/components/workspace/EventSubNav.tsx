'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calendar,
  CheckSquare,
  ExternalLink,
  FileText,
  QrCode,
  Users,
  Award,
} from 'lucide-react';

interface EventSubNavProps {
  eventId: string;
  slug?: string;
  activePath?: string;
}

export default function EventSubNav({ eventId, slug }: EventSubNavProps) {
  const pathname = usePathname();

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      shortLabel: 'Overview',
      href: `/workspace/events/${eventId}`,
      icon: FileText,
      exact: true,
    },
    {
      id: 'checkin',
      label: 'QR Check-in',
      shortLabel: 'Scan QR',
      href: `/workspace/events/${eventId}/checkin`,
      icon: QrCode,
    },
    {
      id: 'registrations',
      label: 'Registrations',
      shortLabel: 'Regs',
      href: `/workspace/events/${eventId}/registrations`,
      icon: Calendar,
    },
    {
      id: 'tasks',
      label: 'Tasks',
      shortLabel: 'Tasks',
      href: `/workspace/events/${eventId}/tasks`,
      icon: CheckSquare,
    },
    {
      id: 'teams',
      label: 'Teams',
      shortLabel: 'Teams',
      href: `/workspace/events/${eventId}/teams`,
      icon: Users,
    },
    {
      id: 'closure',
      label: 'Closure',
      shortLabel: 'Closure',
      href: `/workspace/events/${eventId}/closure`,
      icon: Award,
    },
  ];

  return (
    <nav
      aria-label="Event workspace sections"
      className="w-full border-t border-[var(--border-hairline)] pt-2.5 pb-0.5"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap py-0.5 scrollbar-none [scrollbar-width:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all min-h-[36px] select-none ${
                isActive
                  ? 'bg-[#C01E30] text-white shadow-xs'
                  : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] border border-[var(--border-hairline)]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-white' : 'text-[var(--text-muted)]'}`} />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </Link>
          );
        })}

        {slug && (
          <Link
            href={`/events/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 text-[#C01E30] bg-[#C01E30]/10 border border-[#C01E30]/20 min-h-[36px] hover:bg-[#C01E30]/20 transition-all ml-auto"
          >
            <span>Public</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        )}
      </div>
    </nav>
  );
}
