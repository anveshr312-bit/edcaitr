'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  BadgeCheck,
  Calendar,
  CheckSquare,
  ExternalLink,
  FileText,
  Layers,
  Plus,
  QrCode,
  Users,
} from 'lucide-react';

interface EventSubNavProps {
  eventId: string;
  slug?: string;
  activePath?: string;
  eventKind?: string;
  enabledModules?: string[] | Record<string, boolean> | null;
}

export default function EventSubNav({
  eventId,
  slug,
  eventKind,
  enabledModules,
}: EventSubNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [optimisticHref, setOptimisticHref] = useState<string | null>(null);

  useEffect(() => {
    setOptimisticHref(null);
  }, [pathname]);

  const isModuleEnabled = (moduleId: string) => {
    if (!enabledModules) return true;
    if (Array.isArray(enabledModules)) {
      return enabledModules.length === 0 ? true : enabledModules.includes(moduleId);
    }
    if (typeof enabledModules === 'object') {
      const val = (enabledModules as Record<string, unknown>)[moduleId];
      return val === undefined ? true : Boolean(val);
    }
    return true;
  };

  const phases = useMemo(
    () => [
      {
        id: 'before',
        label: '1. Before Event',
        tabs: [
          {
            id: 'overview',
            label: 'Overview',
            shortLabel: 'Overview',
            href: `/workspace/events/${eventId}`,
            icon: FileText,
            exact: true,
          },
          ...(eventKind === 'flagship' || isModuleEnabled('sub_events')
            ? [
                {
                  id: 'sub-events',
                  label: 'Sub-Events',
                  shortLabel: 'Sub-Events',
                  href: `/workspace/events/${eventId}/sub-events`,
                  icon: Layers,
                },
              ]
            : []),
          {
            id: 'registrations',
            label: 'Registrations',
            shortLabel: 'Regs',
            href: `/workspace/events/${eventId}/registrations`,
            icon: Calendar,
          },
          ...(isModuleEnabled('tasks')
            ? [
                {
                  id: 'tasks',
                  label: 'Tasks',
                  shortLabel: 'Tasks',
                  href: `/workspace/events/${eventId}/tasks`,
                  icon: CheckSquare,
                },
              ]
            : []),
        ],
      },
      {
        id: 'during',
        label: '2. Event Day',
        tabs: [
          {
            id: 'checkin',
            label: 'QR Check-in',
            shortLabel: 'Scan QR',
            href: `/workspace/events/${eventId}/checkin`,
            icon: QrCode,
          },
          ...(isModuleEnabled('teams')
            ? [
                {
                  id: 'teams',
                  label: 'Teams',
                  shortLabel: 'Teams',
                  href: `/workspace/events/${eventId}/teams`,
                  icon: Users,
                },
              ]
            : []),
        ],
      },
      {
        id: 'after',
        label: '3. After Event',
        tabs: [
          ...(isModuleEnabled('certificates')
            ? [
                {
                  id: 'certificates',
                  label: 'Certificates',
                  shortLabel: 'Certs',
                  href: `/workspace/events/${eventId}/certificates`,
                  icon: BadgeCheck,
                },
              ]
            : []),
          {
            id: 'closure',
            label: 'Closure',
            shortLabel: 'Closure',
            href: `/workspace/events/${eventId}/closure`,
            icon: Award,
          },
        ],
      },
    ],
    [eventId, eventKind, enabledModules]
  );

  const tabs = useMemo(() => phases.flatMap((phase) => phase.tabs), [phases]);

  useEffect(() => {
    for (const tab of tabs) {
      if (tab.href !== pathname) {
        router.prefetch(tab.href);
      }
    }
  }, [tabs, pathname, router]);

  const activePath = optimisticHref ?? pathname;

  return (
    <nav
      aria-label="Event workspace sections"
      className="w-full border-t border-black/[0.06] dark:border-white/[0.08] pt-3"
    >
      <div className="flex items-center gap-3 overflow-x-auto flex-nowrap py-0.5 [scrollbar-width:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden">
        {phases.map((phase, phaseIdx) => (
          <div key={phase.id} className="flex items-center gap-1.5 shrink-0">
            {phaseIdx > 0 && (
              <span
                aria-hidden="true"
                className="h-4 w-px bg-black/[0.08] dark:bg-white/[0.1] mx-0.5"
              />
            )}
            <span className="hidden md:inline text-[10px] font-semibold uppercase tracking-wider text-[#777570] dark:text-[#A39E96] pr-1">
              {phase.label}
            </span>
            {phase.tabs.map((tab) => {
              const isActive = tab.exact
                ? activePath === tab.href
                : activePath === tab.href || activePath.startsWith(`${tab.href}/`);
              const Icon = tab.icon;

              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  prefetch
                  onMouseEnter={() => router.prefetch(tab.href)}
                  onClick={() => {
                    if (tab.href !== pathname) setOptimisticHref(tab.href);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[34px] select-none no-underline ${
                    isActive
                      ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                      : 'bg-[#F4F3EF] dark:bg-[#171614] text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-[#C51E2E] dark:text-[#C51E2E]' : 'text-[#777570]'
                    }`}
                  />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        ))}

        <Link
          href={`/workspace/events/${eventId}?modules=1#modules`}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 text-[#777570] dark:text-[#A39E96] border border-dashed border-black/[0.15] dark:border-white/[0.15] min-h-[34px] hover:text-[#202020] dark:hover:text-[#F4F3EF] hover:border-black/[0.3] transition-colors no-underline"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Enable More Modules</span>
        </Link>

        {slug && (
          <Link
            href={`/events/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 text-[#C51E2E] bg-[#C51E2E]/10 min-h-[34px] hover:bg-[#C51E2E]/18 transition-colors ml-auto no-underline"
          >
            <span>Public</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        )}
      </div>
    </nav>
  );
}
