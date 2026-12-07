import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getPublicTeamProfiles, type PublicTeamMember } from '../../lib/events/events';
import { createPageMetadata } from '../../lib/seo';
import { BreadcrumbStructuredData } from '../../components/StructuredData';
import { AnchorsSection } from '../../components/team/AnchorsSection';
import defaultSiteContent from '../../data/siteContent.json';

export const revalidate = 60;

export const metadata: Metadata = createPageMetadata({
  title: 'EDC Core Team — Advisors & Student Core Team',
  description:
    'Meet the advisors and student core team members powering the Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore.',
  path: '/team',
  keywords: [
    'EDC Core Team',
    'EDC Acropolis leadership',
    'Acropolis E-Cell Core Team',
    'Advisors EDC Acropolis',
    'Student coordinators EDC Indore',
    'AIIH Foundation mentors',
  ],
});

export default async function TeamPage() {
  const dbTeam = await getPublicTeamProfiles();
  const contentTeam: PublicTeamMember[] = ((defaultSiteContent as any).team || []).map((m: any, idx: number) => ({
    id: m.id || `team-${idx}`,
    full_name: m.name || 'Team Member',
    bio: m.bio || null,
    designation: m.designation || null,
    linkedin_url: m.linkedin || null,
    avatar_ref: m.image || null,
    role: (m.role as 'director' | 'advisor' | 'core_team') || 'core_team',
    effective_from: null,
    display_order: idx + 1,
  }));

  const currentTeam = dbTeam && dbTeam.length > 0 ? dbTeam : contentTeam;

  return (
    <div className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', path: '/' },
          { name: 'EDC Core Team', path: '/team' },
        ]}
      />

      {/* Header Band */}
      <section className="rounded-2xl border border-border/60 bg-card p-6 sm:p-10 lg:p-12 shadow-xs relative">
        <div className="relative z-10 max-w-3xl space-y-3">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.12] m-0">
            EDC Core Team
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-[54ch] m-0">
            The strategic advisors and student operators who power the venture ecosystem, summit productions, and startup incubation at Acropolis Group of Institutions, Indore.
          </p>
        </div>
      </section>

      {/* Roster Sections */}
      <AnchorsSection members={currentTeam} />

      {/* Subtle Developer Credit */}
      <div className="pt-4 border-t border-border/50 flex justify-center sm:justify-end">
        <Link
          href="/developer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-[#C01E30] transition-colors"
        >
          <span>Meet the Developer</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
