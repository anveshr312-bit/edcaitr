import { cache } from 'react';
import { createAdminClient } from '../auth/authorization';
import { getPublicTeamProfiles } from '../events/events';
import { getImageKitUrl } from '../media/imagekit';
import defaultSiteContent from '../../data/siteContent.json';

export interface MemberLinkedEvent {
  id: string;
  title: string;
  slug: string;
  starts_at: string | null;
  venue: string | null;
  roleLabel: string;
}

export interface MemberCredential {
  id: string;
  title: string;
  issued_at: string;
  eventTitle: string | null;
}

export interface MemberActivityBar {
  label: string;
  value: number;
  highlight?: boolean;
}

export interface MemberProfileSummary {
  id: string;
  fullName: string;
  role: 'director' | 'advisor' | 'core_team' | 'participant';
  designation: string | null;
  domain: string | null;
  college: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  avatarUrl: string | null;
  effectiveFrom: string | null;
  isPublicRoster: boolean;
  stats: {
    eventsCount: number;
    spocCount: number;
    coordinatorCount: number;
    tasksTotal: number;
    tasksCompleted: number;
    tasksInProgress: number;
    taskRatePct: number;
    registrationsCount: number;
    attendedCount: number;
    certsCount: number;
    tenureMonths: number;
  };
  linkedEvents: MemberLinkedEvent[];
  credentials: MemberCredential[];
  activityBars: MemberActivityBar[];
}

const DOMAIN_NAMES: Record<string, string> = {
  research_digital: 'Research & Digital Communications',
  programs_experiences: 'Programs & Experiences',
  partnerships_ecosystem: 'Partnerships & Ecosystem Relations',
};

function computeTenureMonths(sinceIso: string | null): number {
  if (!sinceIso) return 1;
  const start = new Date(sinceIso);
  if (Number.isNaN(start.getTime())) return 1;
  const diffMonths =
    (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
  return Math.max(1, Math.round(diffMonths));
}

export const getMemberProfileSummary = cache(
  async (memberId: string): Promise<MemberProfileSummary | null> => {
    const publicTeam = await getPublicTeamProfiles();
    const publicMatch = publicTeam.find((m) => m.id === memberId);

    // Check siteContent.json static fallback entries (e.g. team-0, dir-1)
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId)) {
      const staticTeam = ((defaultSiteContent as any).team || []) as any[];
      const match =
        publicMatch ||
        staticTeam.find((m, idx) => (m.id || `team-${idx}`) === memberId);
      if (!match) return null;

      return {
        id: memberId,
        fullName: match.full_name || match.name || 'EDC Member',
        role: (match.role as MemberProfileSummary['role']) || 'core_team',
        designation: match.designation || null,
        domain: null,
        college: 'Acropolis Institute of Technology & Research',
        bio: match.bio || null,
        linkedinUrl: match.linkedin_url || match.linkedin || null,
        avatarUrl: getImageKitUrl(match.avatar_ref || match.image || null),
        effectiveFrom: match.effective_from || null,
        isPublicRoster: true,
        stats: {
          eventsCount: 0,
          spocCount: 0,
          coordinatorCount: 0,
          tasksTotal: 0,
          tasksCompleted: 0,
          tasksInProgress: 0,
          taskRatePct: 0,
          registrationsCount: 0,
          attendedCount: 0,
          certsCount: 0,
          tenureMonths: 12,
        },
        linkedEvents: [],
        credentials: [],
        activityBars: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l) => ({
          label: l,
          value: 0,
        })),
      };
    }

    let admin: ReturnType<typeof createAdminClient> | null = null;
    try {
      admin = createAdminClient();
    } catch {
      admin = null;
    }

    if (!admin) {
      if (!publicMatch) return null;
      return {
        id: publicMatch.id,
        fullName: publicMatch.full_name,
        role: publicMatch.role,
        designation: publicMatch.designation,
        domain: null,
        college: null,
        bio: publicMatch.bio,
        linkedinUrl: publicMatch.linkedin_url,
        avatarUrl: getImageKitUrl(publicMatch.avatar_ref),
        effectiveFrom: publicMatch.effective_from,
        isPublicRoster: true,
        stats: {
          eventsCount: 0,
          spocCount: 0,
          coordinatorCount: 0,
          tasksTotal: 0,
          tasksCompleted: 0,
          tasksInProgress: 0,
          taskRatePct: 0,
          registrationsCount: 0,
          attendedCount: 0,
          certsCount: 0,
          tenureMonths: computeTenureMonths(publicMatch.effective_from),
        },
        linkedEvents: [],
        credentials: [],
        activityBars: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l) => ({
          label: l,
          value: 0,
        })),
      };
    }

    const [
      { data: profileRow },
      { data: membershipRows },
      { data: spocRows },
      { data: teamMemberRows },
      { data: taskRows },
      { data: regRows },
      { data: certRows },
    ] = await Promise.all([
      admin
        .from('profiles')
        .select('id, full_name, bio, designation, linkedin_url, avatar_ref, college, domain, is_public, created_at')
        .eq('id', memberId)
        .maybeSingle(),
      admin
        .from('org_memberships')
        .select('role, status, effective_from')
        .eq('user_id', memberId)
        .eq('status', 'approved')
        .is('effective_until', null),
      admin
        .from('event_spocs')
        .select('event_id, is_primary, events(id, title, slug, starts_at, venue, status, audience)')
        .eq('user_id', memberId),
      admin
        .from('event_team_members')
        .select('event_id, team_code, is_coordinator, events(id, title, slug, starts_at, venue, status, audience)')
        .eq('user_id', memberId),
      admin
        .from('tasks')
        .select('id, status, due_at, created_at')
        .eq('assignee_id', memberId),
      admin
        .from('registrations')
        .select('id, status, checked_in_at, created_at')
        .eq('user_id', memberId),
      admin
        .from('certificates')
        .select('id, title, issued_at, events(title)')
        .eq('user_id', memberId)
        .order('issued_at', { ascending: false })
        .limit(8),
    ]);

    if (!profileRow && !publicMatch) return null;

    const highestMembership = (membershipRows || []).sort((a, b) => {
      const rank: Record<string, number> = { director: 1, advisor: 2, core_team: 3, participant: 4 };
      return (rank[a.role] ?? 5) - (rank[b.role] ?? 5);
    })[0];

    const resolvedRole =
      (highestMembership?.role as MemberProfileSummary['role']) ||
      publicMatch?.role ||
      'participant';

    const eventMap = new Map<string, MemberLinkedEvent>();
    for (const s of spocRows || []) {
      const ev: any = Array.isArray(s.events) ? s.events[0] : s.events;
      if (
        ev &&
        ev.audience === 'public' &&
        ['published', 'ongoing', 'wrap_up', 'closed', 'archived'].includes(ev.status)
      ) {
        eventMap.set(ev.id, {
          id: ev.id,
          title: ev.title,
          slug: ev.slug,
          starts_at: ev.starts_at,
          venue: ev.venue,
          roleLabel: s.is_primary ? 'Primary SPOC' : 'Event SPOC',
        });
      }
    }
    let coordinatorCount = 0;
    for (const tm of teamMemberRows || []) {
      if (tm.is_coordinator) coordinatorCount++;
      const ev: any = Array.isArray(tm.events) ? tm.events[0] : tm.events;
      if (
        ev &&
        ev.audience === 'public' &&
        ['published', 'ongoing', 'wrap_up', 'closed', 'archived'].includes(ev.status) &&
        !eventMap.has(ev.id)
      ) {
        eventMap.set(ev.id, {
          id: ev.id,
          title: ev.title,
          slug: ev.slug,
          starts_at: ev.starts_at,
          venue: ev.venue,
          roleLabel: tm.is_coordinator ? `${tm.team_code} Coordinator` : `${tm.team_code} Squad`,
        });
      }
    }

    const tasks = taskRows || [];
    const tasksCompleted = tasks.filter(
      (t) => t.status === 'approved' || t.status === 'submitted'
    ).length;
    const tasksInProgress = tasks.filter(
      (t) => t.status === 'in_progress' || t.status === 'open'
    ).length;
    const taskRatePct = tasks.length > 0 ? Math.round((tasksCompleted / tasks.length) * 100) : 0;

    const regs = regRows || [];
    const attendedCount = regs.filter((r) => Boolean(r.checked_in_at)).length;
    const certs = (certRows || []).map((c: any) => {
      const ev = Array.isArray(c.events) ? c.events[0] : c.events;
      return {
        id: c.id,
        title: c.title,
        issued_at: c.issued_at,
        eventTitle: ev?.title || null,
      };
    });

    // Build 7-day / 7-bucket real activity bars based on task/event/reg timestamps by weekday
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const bumpDate = (iso: string | null | undefined) => {
      if (!iso) return;
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) weekdayCounts[d.getDay()] += 1;
    };
    tasks.forEach((t) => bumpDate(t.created_at));
    regs.forEach((r) => bumpDate(r.created_at));
    Array.from(eventMap.values()).forEach((e) => bumpDate(e.starts_at));
    certs.forEach((c) => bumpDate(c.issued_at));

    const maxVal = Math.max(...weekdayCounts, 0);
    const weekdayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const activityBars: MemberActivityBar[] = weekdayLabels.map((label, idx) => ({
      label,
      value: weekdayCounts[idx],
      highlight: maxVal > 0 && weekdayCounts[idx] === maxVal,
    }));

    const effectiveFrom = highestMembership?.effective_from ?? publicMatch?.effective_from ?? null;

    return {
      id: profileRow?.id ?? publicMatch?.id ?? memberId,
      fullName: profileRow?.full_name || publicMatch?.full_name || 'EDC Member',
      role: resolvedRole,
      designation:
        profileRow?.designation ||
        publicMatch?.designation ||
        (profileRow?.domain ? DOMAIN_NAMES[profileRow.domain] : null),
      domain: profileRow?.domain ? DOMAIN_NAMES[profileRow.domain] || profileRow.domain : null,
      college: profileRow?.college || null,
      bio: profileRow?.bio || publicMatch?.bio || null,
      linkedinUrl: profileRow?.linkedin_url || publicMatch?.linkedin_url || null,
      avatarUrl: getImageKitUrl(profileRow?.avatar_ref || publicMatch?.avatar_ref || null),
      effectiveFrom,
      isPublicRoster: Boolean(profileRow?.is_public || publicMatch),
      stats: {
        eventsCount: eventMap.size,
        spocCount: (spocRows || []).length,
        coordinatorCount,
        tasksTotal: tasks.length,
        tasksCompleted,
        tasksInProgress,
        taskRatePct,
        registrationsCount: regs.length,
        attendedCount,
        certsCount: certs.length,
        tenureMonths: computeTenureMonths(effectiveFrom ?? profileRow?.created_at ?? null),
      },
      linkedEvents: Array.from(eventMap.values())
        .sort((a, b) => {
          if (!a.starts_at) return 1;
          if (!b.starts_at) return -1;
          return new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime();
        })
        .slice(0, 6),
      credentials: certs,
      activityBars,
    };
  }
);
