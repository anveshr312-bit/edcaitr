import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { createAdminClient, type AppRole } from '../auth/authorization';
import { getImageKitUrl } from '../media/imagekit';
import { CACHE_TAGS } from '../cache/tags';

export interface AcademicYearOption {
  code: string;
  label: string;
  starts_on: string;
  ends_on: string;
  is_current: boolean;
}

export interface DataQualityNotice {
  hasStaffAttendanceTable: boolean;
  hasAssignmentHistoryTable: boolean;
  hasAcademicYearsTable: boolean;
  hasEventOutcomeColumn: boolean;
  unverifiedPastEventsCount: number;
  unrecordedStaffAttendanceEventsCount: number;
}

export interface OrganizationOverviewMetrics {
  academicYear: string;
  academicYearLabel: string;
  eventsConducted: number | null;
  upcomingEvents: number;
  totalEventsInScope: number;
  totalRegistrations: number;
  audienceReached: number;
  totalEventVisits: number;
  coreTeamMembers: number;
  speakersHosted: number;
  certificatesIssued: number;
  dataQuality: DataQualityNotice;
}

export interface OrganizationTrendPoint {
  periodKey: string;
  label: string;
  eventsScheduled: number;
  eventsConducted: number;
  registrations: number;
  verifiedAttendance: number;
  uniqueAudienceCumulative: number;
}

export interface EventParticipationComparison {
  eventId: string;
  title: string;
  slug: string;
  startsAt: string | null;
  status: string;
  outcome: string | null;
  registrations: number;
  verifiedAttendance: number;
  attendanceRatePct: number | null;
  speakersCount: number;
  speakerNames: string[];
  certificatesIssued: number;
  leadName: string | null;
  spocNames: string[];
  isPaid: boolean;
  feeAmount: number | null;
}

export interface OrganizationTrendsPayload {
  academicYear: string;
  monthlySeries: OrganizationTrendPoint[];
  eventComparisons: EventParticipationComparison[];
  eventBreakdowns: EventParticipationComparison[];
}

export interface PersonalJourneyMetrics {
  userId: string;
  academicYear: string;
  academicYearLabel: string;
  eventsAttended: number | null;
  eventsLed: number;
  spocAssignments: number;
  tasksCompleted: number; // ONLY approved tasks
  tasksSubmitted: number;
  tasksInProgress: number;
  tasksTodo: number;
  tasksTotal: number;
  squadsJoined: number;
  squadCodes: string[];
  certificatesEarned: number;
  eligibleAssignedEvents: number;
  unrecordedEligibleEvents: number;
  attendanceRatePct: number | null;
  attendanceTrackingStatus: 'complete' | 'partial' | 'no_records' | 'schema_pending';
}

export interface MemberEventHistoryItem {
  eventId: string;
  title: string;
  slug: string;
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  posterUrl: string | null;
  status: string;
  outcome: string | null;
  involvementKind: 'organizing' | 'attending' | 'both';
  roles: string[];
  isActiveAssignment: boolean;
  hadRemovedAssignment: boolean;
  squads: { code: string; isCoordinator: boolean; active: boolean }[];
  attendanceStatus: 'present' | 'excused' | 'absent' | 'checked_in' | 'not_recorded' | 'upcoming';
  checkedInAt: string | null;
  tasksAssigned: number;
  tasksApproved: number;
  certificate: {
    id: string;
    code: string;
    title: string;
    issuedAt: string;
  } | null;
}

export interface MemberActivityItem {
  id: string;
  kind:
    | 'task_assigned'
    | 'task_approved'
    | 'squad_assigned'
    | 'squad_removed'
    | 'spoc_assigned'
    | 'attendance_verified'
    | 'certificate_issued';
  title: string;
  detail: string;
  href: string;
  timestamp: string;
}

export interface MemberContributionsPayload {
  userId: string;
  academicYear: string;
  recentActivity: MemberActivityItem[];
  upcomingEvents: {
    eventId: string;
    title: string;
    slug: string;
    startsAt: string | null;
    venue: string | null;
    status: string;
    involvement: string | null;
  }[];
  squadHistory: {
    teamCode: string;
    teamName: string;
    eventsCount: number;
    coordinatorEventsCount: number;
    isCurrentlyActive: boolean;
  }[];
  taskBreakdown: {
    approved: number;
    submitted: number;
    inProgress: number;
    changesRequested: number;
    todo: number;
    total: number;
  };
}

// ---------------------------------------------------------------------------
// Academic Year Helpers (Indian July–June default fallback)
// ---------------------------------------------------------------------------

function buildFallbackAcademicYears(): AcademicYearOption[] {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth(); // 0-indexed: July = 6
  const currentStartYear = m >= 6 ? y : y - 1;

  const years: AcademicYearOption[] = [];
  for (let sy = currentStartYear - 2; sy <= currentStartYear; sy++) {
    const nextShort = String(sy + 1).slice(-2);
    years.push({
      code: `${sy}-${nextShort}`,
      label: `AY ${sy}–${nextShort}`,
      starts_on: `${sy}-07-01`,
      ends_on: `${sy + 1}-06-30`,
      is_current: sy === currentStartYear,
    });
  }
  return years.reverse();
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the')
  );
}

const fetchAcademicYearsConfigCached = unstable_cache(
  async (): Promise<{
    years: AcademicYearOption[];
    currentCode: string;
    hasTable: boolean;
  }> => {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('academic_years')
      .select('code, label, starts_on, ends_on, is_current')
      .order('starts_on', { ascending: false });

    if (!error && data && data.length > 0) {
      const current = data.find((ay) => ay.is_current) ?? data[0];
      return {
        years: data as AcademicYearOption[],
        currentCode: current.code,
        hasTable: true,
      };
    }

    const fallback = buildFallbackAcademicYears();
    const current = fallback.find((ay) => ay.is_current) ?? fallback[0];
    return {
      years: fallback,
      currentCode: current.code,
      hasTable: false,
    };
  },
  ['analytics-academic-years-v1'],
  { revalidate: 300, tags: [CACHE_TAGS.ANALYTICS] }
);

export const getAcademicYearsConfig = cache(async (): Promise<{
  years: AcademicYearOption[];
  currentCode: string;
  hasTable: boolean;
}> => fetchAcademicYearsConfigCached());

export function resolveAcademicYearSelection(
  requested: string | null | undefined,
  years: AcademicYearOption[],
  currentCode: string
): { mode: 'lifetime' | 'year'; year: AcademicYearOption | null; label: string; key: string } {
  const raw = (requested ?? 'lifetime').trim();
  if (!raw || raw.toLowerCase() === 'lifetime' || raw.toLowerCase() === 'all') {
    return { mode: 'lifetime', year: null, label: 'Lifetime', key: 'lifetime' };
  }
  if (raw.toLowerCase() === 'current') {
    const found = years.find((y) => y.code === currentCode) ?? years[0] ?? null;
    return found
      ? { mode: 'year', year: found, label: found.label, key: found.code }
      : { mode: 'lifetime', year: null, label: 'Lifetime', key: 'lifetime' };
  }
  const exact = years.find((y) => y.code === raw);
  if (exact) {
    return { mode: 'year', year: exact, label: exact.label, key: exact.code };
  }
  return { mode: 'lifetime', year: null, label: 'Lifetime', key: 'lifetime' };
}

function eventMatchesAcademicYear(
  ev: { starts_at?: string | null; created_at?: string | null; academic_year_code?: string | null },
  selectedYear: AcademicYearOption | null
): boolean {
  if (!selectedYear) return true;
  if (ev.academic_year_code) {
    return ev.academic_year_code === selectedYear.code;
  }
  const refIso = ev.starts_at || ev.created_at;
  if (!refIso) return false;
  const day = refIso.slice(0, 10);
  return day >= selectedYear.starts_on && day <= selectedYear.ends_on;
}

function timestampMatchesAcademicYear(
  iso: string | null | undefined,
  selectedYear: AcademicYearOption | null
): boolean {
  if (!selectedYear) return true;
  if (!iso) return false;
  const day = iso.slice(0, 10);
  return day >= selectedYear.starts_on && day <= selectedYear.ends_on;
}

// ---------------------------------------------------------------------------
// Safe Base Event Loader (handles pre-019 and post-019 schemas gracefully)
// ---------------------------------------------------------------------------

interface RawEventRow {
  id: string;
  slug: string;
  title: string;
  starts_at: string | null;
  ends_at: string | null;
  venue: string | null;
  poster_ref: string | null;
  status: string;
  created_at: string;
  outcome?: string | null;
  conducted_at?: string | null;
  academic_year_code?: string | null;
  is_paid?: boolean | null;
  fee_amount?: number | null;
  lead_user_id?: string | null;
}

const fetchAllEventsCached = unstable_cache(
  async (): Promise<{
    events: RawEventRow[];
    hasOutcomeColumn: boolean;
  }> => {
    const admin = createAdminClient();
    const full = await admin
      .from('events')
      .select('id, slug, title, starts_at, ends_at, venue, poster_ref, status, created_at, outcome, conducted_at, academic_year_code, is_paid, fee_amount, lead_user_id')
      .order('starts_at', { ascending: false, nullsFirst: false });

    if (!full.error && full.data) {
      return { events: full.data as RawEventRow[], hasOutcomeColumn: true };
    }

    const fallback = await admin
      .from('events')
      .select('id, slug, title, starts_at, ends_at, venue, poster_ref, status, created_at, is_paid, fee_amount')
      .order('starts_at', { ascending: false, nullsFirst: false });

    return { events: (fallback.data ?? []) as RawEventRow[], hasOutcomeColumn: false };
  },
  ['analytics-all-events-v2'],
  { revalidate: 30, tags: [CACHE_TAGS.EVENTS, CACHE_TAGS.ANALYTICS] }
);

const fetchAllEventsSafe = cache(async (_admin?: ReturnType<typeof createAdminClient>) => {
  return fetchAllEventsCached();
});

async function fetchOptionalTable<T>(
  query: PromiseLike<{ data: T[] | null; error: { code?: string; message?: string } | null }>
): Promise<{ rows: T[]; available: boolean }> {
  const { data, error } = await query;
  if (error && isMissingRelationError(error)) {
    return { rows: [], available: false };
  }
  return { rows: data ?? [], available: !error };
}

// ---------------------------------------------------------------------------
// Organization Overview & Trends
// ---------------------------------------------------------------------------

const getOrganizationOverviewCached = unstable_cache(
  async (academicYearParam: string): Promise<OrganizationOverviewMetrics> => {
    return computeOrganizationOverview(academicYearParam);
  },
  ['org-overview-v1'],
  { revalidate: 30, tags: [CACHE_TAGS.ANALYTICS, CACHE_TAGS.EVENTS, CACHE_TAGS.ORG_ROLES] }
);

export const getOrganizationOverview = cache(async (
  academicYearParam?: string | null
): Promise<OrganizationOverviewMetrics> => {
  return getOrganizationOverviewCached((academicYearParam ?? 'lifetime').trim() || 'lifetime');
});

async function computeOrganizationOverview(
  academicYearParam?: string | null
): Promise<OrganizationOverviewMetrics> {
  const admin = createAdminClient();
  const ayConfig = await getAcademicYearsConfig();
  const resolvedAy = resolveAcademicYearSelection(academicYearParam, ayConfig.years, ayConfig.currentCode);

  const [
    { events, hasOutcomeColumn },
    { data: registrations },
    { data: attendanceLogs },
    { data: memberships },
    { data: guests },
    { data: certificates },
    staffAttCheck,
    assignHistCheck,
  ] = await Promise.all([
    fetchAllEventsSafe(admin),
    admin.from('registrations').select('id, event_id, user_id, status'),
    admin.from('attendance_logs').select('id, registration_id, event_id, checked_in_at'),
    admin.from('org_memberships').select('user_id, role, status, effective_from, effective_until'),
    admin.from('event_guests').select('id, event_id'),
    admin.from('certificates').select('id, event_id, issued_at'),
    fetchOptionalTable<{ id: string; event_id: string }>(
      admin.from('staff_event_attendance').select('id, event_id').limit(1)
    ),
    fetchOptionalTable<{ id: string }>(
      admin.from('event_assignment_history').select('id').limit(1)
    ),
  ]);

  const scopedEvents = events.filter((ev) => eventMatchesAcademicYear(ev, resolvedAy.year));
  const scopedEventIds = new Set(scopedEvents.map((e) => e.id));
  const nowMs = Date.now();

  const conductedEvents = hasOutcomeColumn
    ? scopedEvents.filter((e) => e.outcome === 'conducted')
    : [];

  const unverifiedPastEventsCount = scopedEvents.filter((e) => {
    if (e.status === 'cancelled' || e.status === 'draft') return false;
    if (hasOutcomeColumn && e.outcome != null) return false;
    const isPastByTime = e.ends_at
      ? new Date(e.ends_at).getTime() < nowMs
      : e.starts_at
        ? new Date(e.starts_at).getTime() < nowMs
        : false;
    return ['wrap_up', 'closed', 'archived'].includes(e.status) || isPastByTime;
  }).length;

  const upcomingEvents = scopedEvents.filter((e) => {
    if (!['published', 'ongoing'].includes(e.status)) return false;
    if (hasOutcomeColumn && (e.outcome === 'conducted' || e.outcome === 'cancelled' || e.outcome === 'not_conducted')) {
      return false;
    }
    if (!e.starts_at) return true;
    const refTime = e.ends_at ? new Date(e.ends_at).getTime() : new Date(e.starts_at).getTime();
    return refTime >= nowMs;
  }).length;

  const activeRegistrations = (registrations ?? []).filter(
    (r) => r.status !== 'cancelled' && scopedEventIds.has(r.event_id)
  );
  const regById = new Map(activeRegistrations.map((r) => [r.id, r]));

  const scopedAttendance = (attendanceLogs ?? []).filter((a) => scopedEventIds.has(a.event_id));
  const uniqueAudience = new Set<string>();
  for (const att of scopedAttendance) {
    const reg = regById.get(att.registration_id);
    if (reg?.user_id) uniqueAudience.add(reg.user_id);
  }

  const today = new Date().toISOString().slice(0, 10);
  const activeCoreTeamIds = new Set<string>();
  for (const m of memberships ?? []) {
    if (m.status !== 'approved' || m.role !== 'core_team') continue;
    const activeToday = !m.effective_until || m.effective_until > today;
    if (resolvedAy.year) {
      const startedBeforeEnd = !m.effective_from || m.effective_from <= resolvedAy.year.ends_on;
      const endedAfterStart = !m.effective_until || m.effective_until >= resolvedAy.year.starts_on;
      if (startedBeforeEnd && endedAfterStart && (resolvedAy.year.is_current ? activeToday : true)) {
        activeCoreTeamIds.add(m.user_id);
      }
    } else if (activeToday) {
      activeCoreTeamIds.add(m.user_id);
    }
  }

  const validSpeakerEventIds = new Set(
    scopedEvents
      .filter((e) => e.status !== 'draft' && e.status !== 'cancelled')
      .map((e) => e.id)
  );
  const speakersHosted = (guests ?? []).filter((g) => validSpeakerEventIds.has(g.event_id)).length;
  const certificatesIssued = (certificates ?? []).filter((c) => scopedEventIds.has(c.event_id)).length;

  return {
    academicYear: resolvedAy.key,
    academicYearLabel: resolvedAy.label,
    eventsConducted: hasOutcomeColumn ? conductedEvents.length : null,
    upcomingEvents,
    totalEventsInScope: scopedEvents.length,
    totalRegistrations: activeRegistrations.length,
    audienceReached: uniqueAudience.size,
    totalEventVisits: scopedAttendance.length,
    coreTeamMembers: activeCoreTeamIds.size,
    speakersHosted,
    certificatesIssued,
    dataQuality: {
      hasStaffAttendanceTable: staffAttCheck.available,
      hasAssignmentHistoryTable: assignHistCheck.available,
      hasAcademicYearsTable: ayConfig.hasTable,
      hasEventOutcomeColumn: hasOutcomeColumn,
      unverifiedPastEventsCount,
      unrecordedStaffAttendanceEventsCount: 0,
    },
  };
}

const getOrganizationTrendsCached = unstable_cache(
  async (academicYearParam: string): Promise<OrganizationTrendsPayload> => {
    return computeOrganizationTrends(academicYearParam);
  },
  ['org-trends-v2'],
  { revalidate: 30, tags: [CACHE_TAGS.ANALYTICS, CACHE_TAGS.EVENTS] }
);

export const getOrganizationTrends = cache(async (
  academicYearParam?: string | null
): Promise<OrganizationTrendsPayload> => {
  return getOrganizationTrendsCached((academicYearParam ?? 'lifetime').trim() || 'lifetime');
});

async function computeOrganizationTrends(
  academicYearParam?: string | null
): Promise<OrganizationTrendsPayload> {
  const admin = createAdminClient();
  const ayConfig = await getAcademicYearsConfig();
  const resolvedAy = resolveAcademicYearSelection(academicYearParam, ayConfig.years, ayConfig.currentCode);

  const [
    { events, hasOutcomeColumn },
    { data: registrations },
    { data: attendanceLogs },
    { data: guestRows },
    { data: certRows },
    { data: spocRows },
    { data: profileRows },
  ] = await Promise.all([
    fetchAllEventsSafe(admin),
    admin.from('registrations').select('id, event_id, user_id, status, created_at'),
    admin.from('attendance_logs').select('id, registration_id, event_id, checked_in_at'),
    admin.from('event_guests').select('event_id, full_name').order('display_order'),
    admin.from('certificates').select('id, event_id'),
    admin.from('event_spocs').select('event_id, user_id, is_primary'),
    admin.from('profiles').select('id, full_name'),
  ]);

  const scopedEvents = events
    .filter((ev) => eventMatchesAcademicYear(ev, resolvedAy.year) && ev.status !== 'draft')
    .sort((a, b) => {
      const ta = new Date(a.starts_at || a.created_at).getTime();
      const tb = new Date(b.starts_at || b.created_at).getTime();
      return ta - tb;
    });

  const scopedEventIds = new Set(scopedEvents.map((e) => e.id));
  const activeRegs = (registrations ?? []).filter(
    (r) => r.status !== 'cancelled' && scopedEventIds.has(r.event_id)
  );
  const regById = new Map(activeRegs.map((r) => [r.id, r]));
  const scopedAtt = (attendanceLogs ?? []).filter((a) => scopedEventIds.has(a.event_id));

  // Monthly grouping
  const monthBuckets = new Map<
    string,
    {
      periodKey: string;
      label: string;
      eventsScheduled: number;
      eventsConducted: number;
      registrations: number;
      verifiedAttendance: number;
      usersSeenInMonth: Set<string>;
    }
  >();

  const ensureBucket = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    let b = monthBuckets.get(key);
    if (!b) {
      b = {
        periodKey: key,
        label: new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' }).format(d),
        eventsScheduled: 0,
        eventsConducted: 0,
        registrations: 0,
        verifiedAttendance: 0,
        usersSeenInMonth: new Set<string>(),
      };
      monthBuckets.set(key, b);
    }
    return b;
  };

  for (const ev of scopedEvents) {
    const b = ensureBucket(ev.starts_at || ev.created_at);
    if (!b) continue;
    if (ev.status !== 'cancelled') b.eventsScheduled += 1;
    if (hasOutcomeColumn && ev.outcome === 'conducted') b.eventsConducted += 1;
  }

  for (const r of activeRegs) {
    const b = ensureBucket(r.created_at);
    if (b) b.registrations += 1;
  }

  for (const a of scopedAtt) {
    const b = ensureBucket(a.checked_in_at);
    if (!b) continue;
    b.verifiedAttendance += 1;
    const reg = regById.get(a.registration_id);
    if (reg?.user_id) b.usersSeenInMonth.add(reg.user_id);
  }

  const cumulativeUsers = new Set<string>();
  const monthlySeries: OrganizationTrendPoint[] = Array.from(monthBuckets.values())
    .sort((a, b) => a.periodKey.localeCompare(b.periodKey))
    .map((b) => {
      b.usersSeenInMonth.forEach((u) => cumulativeUsers.add(u));
      return {
        periodKey: b.periodKey,
        label: b.label,
        eventsScheduled: b.eventsScheduled,
        eventsConducted: b.eventsConducted,
        registrations: b.registrations,
        verifiedAttendance: b.verifiedAttendance,
        uniqueAudienceCumulative: cumulativeUsers.size,
      };
    });

  // Per-event registrations vs verified attendance
  const regCountByEvent = new Map<string, number>();
  for (const r of activeRegs) {
    regCountByEvent.set(r.event_id, (regCountByEvent.get(r.event_id) ?? 0) + 1);
  }
  const attCountByEvent = new Map<string, number>();
  for (const a of scopedAtt) {
    attCountByEvent.set(a.event_id, (attCountByEvent.get(a.event_id) ?? 0) + 1);
  }

  const profileNameById = new Map<string, string>();
  for (const p of profileRows ?? []) {
    if (p.id && p.full_name) profileNameById.set(String(p.id), String(p.full_name).trim());
  }

  const speakerNamesByEvent = new Map<string, string[]>();
  for (const g of guestRows ?? []) {
    if (!g.event_id || !scopedEventIds.has(g.event_id) || !g.full_name) continue;
    const list = speakerNamesByEvent.get(g.event_id) ?? [];
    list.push(String(g.full_name).trim());
    speakerNamesByEvent.set(g.event_id, list);
  }

  const certCountByEvent = new Map<string, number>();
  for (const c of certRows ?? []) {
    if (!c.event_id || !scopedEventIds.has(c.event_id)) continue;
    certCountByEvent.set(c.event_id, (certCountByEvent.get(c.event_id) ?? 0) + 1);
  }

  const spocNamesByEvent = new Map<string, string[]>();
  const primarySpocByEvent = new Map<string, string>();
  for (const s of spocRows ?? []) {
    if (!s.event_id || !scopedEventIds.has(s.event_id)) continue;
    const name = profileNameById.get(String(s.user_id));
    if (!name) continue;
    const list = spocNamesByEvent.get(s.event_id) ?? [];
    if (!list.includes(name)) list.push(name);
    spocNamesByEvent.set(s.event_id, list);
    if (s.is_primary && !primarySpocByEvent.has(s.event_id)) {
      primarySpocByEvent.set(s.event_id, name);
    }
  }

  const toComparison = (e: RawEventRow): EventParticipationComparison => {
    const regCount = regCountByEvent.get(e.id) ?? 0;
    const attCount = attCountByEvent.get(e.id) ?? 0;
    const speakerNames = speakerNamesByEvent.get(e.id) ?? [];
    const spocNames = spocNamesByEvent.get(e.id) ?? [];
    const leadFromCol = e.lead_user_id ? profileNameById.get(String(e.lead_user_id)) ?? null : null;
    const leadName = leadFromCol || primarySpocByEvent.get(e.id) || spocNames[0] || null;
    return {
      eventId: e.id,
      title: e.title,
      slug: e.slug,
      startsAt: e.starts_at,
      status: e.status,
      outcome: e.outcome ?? null,
      registrations: regCount,
      verifiedAttendance: attCount,
      attendanceRatePct: regCount > 0 ? Math.round((attCount / regCount) * 100) : null,
      speakersCount: speakerNames.length,
      speakerNames,
      certificatesIssued: certCountByEvent.get(e.id) ?? 0,
      leadName,
      spocNames,
      isPaid: Boolean(e.is_paid),
      feeAmount: e.fee_amount ?? null,
    };
  };

  const eventBreakdowns: EventParticipationComparison[] = [...scopedEvents]
    .sort((a, b) => new Date(b.starts_at || b.created_at).getTime() - new Date(a.starts_at || a.created_at).getTime())
    .map(toComparison);

  const eventComparisons: EventParticipationComparison[] = scopedEvents
    .filter((e) => e.status !== 'cancelled')
    .slice(-12)
    .map(toComparison);

  return {
    academicYear: resolvedAy.key,
    monthlySeries,
    eventComparisons,
    eventBreakdowns,
  };
}

// ---------------------------------------------------------------------------
// Personal Journey, Event History & Contributions
// ---------------------------------------------------------------------------

const fetchMemberRawBundleCached = unstable_cache(
  async (userId: string) => {
    const admin = createAdminClient();
    const [
      { events, hasOutcomeColumn },
      { data: opTeams },
      { data: spocRows },
      { data: teamRows },
      assignHistoryRes,
      staffAttRes,
      { data: regRows },
      { data: attRows },
      { data: taskRows },
      { data: certRows },
    ] = await Promise.all([
      fetchAllEventsCached(),
      admin.from('operational_teams').select('code, name'),
      admin.from('event_spocs').select('event_id, is_primary, created_at').eq('user_id', userId),
      admin.from('event_team_members').select('event_id, team_code, is_coordinator, created_at').eq('user_id', userId),
      fetchOptionalTable<{
        id: string;
        assignment_type: 'spoc' | 'team_member';
        event_id: string;
        team_code: string | null;
        is_primary: boolean;
        is_coordinator: boolean;
        action: 'assigned' | 'removed';
        assigned_at: string;
        removed_at: string | null;
      }>(
        admin
          .from('event_assignment_history')
          .select('id, assignment_type, event_id, team_code, is_primary, is_coordinator, action, assigned_at, removed_at')
          .eq('user_id', userId)
          .order('assigned_at', { ascending: false })
          .limit(60)
      ),
      fetchOptionalTable<{
        event_id: string;
        status: 'present' | 'excused' | 'absent';
        checked_in_at: string | null;
        created_at: string;
      }>(
        admin
          .from('staff_event_attendance')
          .select('event_id, status, checked_in_at, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
      ),
      admin.from('registrations').select('id, event_id, status').eq('user_id', userId),
      admin
        .from('attendance_logs')
        .select('registration_id, event_id, checked_in_at, registrations!inner(user_id)')
        .eq('registrations.user_id', userId),
      admin
        .from('tasks')
        .select('id, event_id, team_code, title, status, created_at, updated_at')
        .eq('assignee_id', userId)
        .order('updated_at', { ascending: false })
        .limit(150),
      admin
        .from('certificates')
        .select('id, event_id, certificate_code, title, issued_at')
        .eq('user_id', userId)
        .order('issued_at', { ascending: false }),
    ]);

    return {
      events,
      hasOutcomeColumn,
      opTeams: opTeams ?? [],
      spocRows: spocRows ?? [],
      teamRows: teamRows ?? [],
      assignHistoryRes,
      staffAttRes,
      regRows: regRows ?? [],
      attRows: attRows ?? [],
      taskRows: taskRows ?? [],
      certRows: certRows ?? [],
    };
  },
  ['member-analytics-raw-v1'],
  { revalidate: 20, tags: [CACHE_TAGS.ANALYTICS, CACHE_TAGS.EVENTS, CACHE_TAGS.ORG_ROLES] }
);

const getMemberRawBundle = cache(async (userId: string) => fetchMemberRawBundleCached(userId));

export const getMemberJourneySummary = cache(async (
  userId: string,
  academicYearParam?: string | null
): Promise<PersonalJourneyMetrics> => {
  const ayConfig = await getAcademicYearsConfig();
  const resolvedAy = resolveAcademicYearSelection(academicYearParam, ayConfig.years, ayConfig.currentCode);

  const {
    events,
    hasOutcomeColumn,
    spocRows,
    teamRows,
    assignHistoryRes,
    staffAttRes,
    regRows,
    attRows,
    taskRows,
    certRows,
  } = await getMemberRawBundle(userId);

  const eventById = new Map(events.map((e) => [e.id, e]));
  const scopedEventIds = new Set(
    events.filter((e) => eventMatchesAcademicYear(e, resolvedAy.year)).map((e) => e.id)
  );

  // SPOC & Lead assignments (never uses events.created_by!)
  const spocEventIds = new Set<string>();
  const ledEventIds = new Set<string>();
  const assignedEventIds = new Set<string>();
  const squadCodes = new Set<string>();

  for (const s of spocRows ?? []) {
    if (!scopedEventIds.has(s.event_id)) continue;
    spocEventIds.add(s.event_id);
    ledEventIds.add(s.event_id);
    assignedEventIds.add(s.event_id);
  }
  for (const tm of teamRows ?? []) {
    if (!scopedEventIds.has(tm.event_id)) continue;
    assignedEventIds.add(tm.event_id);
    squadCodes.add(tm.team_code);
    if (tm.is_coordinator) ledEventIds.add(tm.event_id);
  }
  for (const h of assignHistoryRes.rows) {
    if (!scopedEventIds.has(h.event_id)) continue;
    assignedEventIds.add(h.event_id);
    if (h.assignment_type === 'spoc') {
      spocEventIds.add(h.event_id);
      ledEventIds.add(h.event_id);
    } else if (h.assignment_type === 'team_member') {
      if (h.team_code) squadCodes.add(h.team_code);
      if (h.is_coordinator) ledEventIds.add(h.event_id);
    }
  }

  // Tasks — ONLY status === 'approved' counts as completed!
  const scopedTasks = (taskRows ?? []).filter((t) => scopedEventIds.has(t.event_id));
  const tasksCompleted = scopedTasks.filter((t) => t.status === 'approved').length;
  const tasksSubmitted = scopedTasks.filter((t) => t.status === 'submitted').length;
  const tasksInProgress = scopedTasks.filter((t) => t.status === 'in_progress').length;
  const tasksTodo = scopedTasks.filter(
    (t) => t.status === 'todo' || t.status === 'changes_requested'
  ).length;

  // Certificates
  const scopedCerts = (certRows ?? []).filter((c) =>
    scopedEventIds.has(c.event_id) || timestampMatchesAcademicYear(c.issued_at, resolvedAy.year)
  );

  // Verified attendance: separate staff_event_attendance + verified participant attendance_logs
  const staffAttByEvent = new Map(
    staffAttRes.rows
      .filter((s) => scopedEventIds.has(s.event_id))
      .map((s) => [s.event_id, s])
  );
  const participantCheckedInEventIds = new Set(
    (attRows ?? [])
      .filter((a) => scopedEventIds.has(a.event_id))
      .map((a) => a.event_id)
  );
  void regRows;

  const attendedEventIds = new Set<string>();
  for (const [evId, s] of staffAttByEvent.entries()) {
    if (s.status === 'present') attendedEventIds.add(evId);
  }
  for (const evId of participantCheckedInEventIds) {
    attendedEventIds.add(evId);
  }

  // Eligible assigned events = non-draft, non-cancelled assigned events that were conducted or past/closed
  const nowMs = Date.now();
  const eligibleAssignedEventIds: string[] = [];
  for (const evId of assignedEventIds) {
    const ev = eventById.get(evId);
    if (!ev || ev.status === 'draft' || ev.status === 'cancelled') continue;
    if (hasOutcomeColumn && (ev.outcome === 'cancelled' || ev.outcome === 'not_conducted')) continue;
    const isConductedOrPast =
      (hasOutcomeColumn && ev.outcome === 'conducted') ||
      ['wrap_up', 'closed', 'archived'].includes(ev.status) ||
      (ev.starts_at ? new Date(ev.starts_at).getTime() < nowMs : false);
    if (isConductedOrPast) {
      eligibleAssignedEventIds.push(evId);
    }
  }

  let recordedEligible = 0;
  let presentEligible = 0;
  let unrecordedEligible = 0;

  for (const evId of eligibleAssignedEventIds) {
    const staffRec = staffAttByEvent.get(evId);
    const hasParticipantAtt = participantCheckedInEventIds.has(evId);
    if (staffRec) {
      if (staffRec.status === 'excused') continue;
      recordedEligible++;
      if (staffRec.status === 'present') presentEligible++;
    } else if (hasParticipantAtt) {
      recordedEligible++;
      presentEligible++;
    } else {
      unrecordedEligible++;
    }
  }

  let attendanceTrackingStatus: PersonalJourneyMetrics['attendanceTrackingStatus'] = 'complete';
  if (!staffAttRes.available && participantCheckedInEventIds.size === 0 && eligibleAssignedEventIds.length > 0) {
    attendanceTrackingStatus = 'schema_pending';
  } else if (eligibleAssignedEventIds.length === 0) {
    attendanceTrackingStatus = 'complete';
  } else if (recordedEligible === 0) {
    attendanceTrackingStatus = 'no_records';
  } else if (unrecordedEligible > 0) {
    attendanceTrackingStatus = 'partial';
  }

  const attendanceRatePct =
    recordedEligible > 0 ? Math.round((presentEligible / recordedEligible) * 100) : null;

  const eventsAttended =
    !staffAttRes.available && attendedEventIds.size === 0 && eligibleAssignedEventIds.length > 0
      ? null
      : attendedEventIds.size;

  return {
    userId,
    academicYear: resolvedAy.key,
    academicYearLabel: resolvedAy.label,
    eventsAttended,
    eventsLed: ledEventIds.size,
    spocAssignments: spocEventIds.size,
    tasksCompleted,
    tasksSubmitted,
    tasksInProgress,
    tasksTodo,
    tasksTotal: scopedTasks.length,
    squadsJoined: squadCodes.size,
    squadCodes: Array.from(squadCodes).sort(),
    certificatesEarned: scopedCerts.length,
    eligibleAssignedEvents: eligibleAssignedEventIds.length,
    unrecordedEligibleEvents: unrecordedEligible,
    attendanceRatePct,
    attendanceTrackingStatus,
  };
});

export const getMemberEventHistory = cache(async (
  userId: string,
  academicYearParam?: string | null
): Promise<MemberEventHistoryItem[]> => {
  const ayConfig = await getAcademicYearsConfig();
  const resolvedAy = resolveAcademicYearSelection(academicYearParam, ayConfig.years, ayConfig.currentCode);

  const {
    events,
    spocRows,
    teamRows,
    assignHistoryRes,
    staffAttRes,
    regRows,
    attRows,
    taskRows,
    certRows,
  } = await getMemberRawBundle(userId);

  const eventById = new Map(events.map((e) => [e.id, e]));
  const involvedEventIds = new Set<string>();

  for (const s of spocRows ?? []) involvedEventIds.add(s.event_id);
  for (const tm of teamRows ?? []) involvedEventIds.add(tm.event_id);
  for (const h of assignHistoryRes.rows) involvedEventIds.add(h.event_id);
  for (const st of staffAttRes.rows) involvedEventIds.add(st.event_id);
  for (const r of regRows ?? []) if (r.status !== 'cancelled') involvedEventIds.add(r.event_id);
  for (const c of certRows ?? []) involvedEventIds.add(c.event_id);

  const staffAttMap = new Map(staffAttRes.rows.map((s) => [s.event_id, s]));
  const partAttMap = new Map((attRows ?? []).map((a) => [a.event_id, a]));
  const certMap = new Map((certRows ?? []).map((c) => [c.event_id, c]));
  const regEventSet = new Set((regRows ?? []).filter((r) => r.status !== 'cancelled').map((r) => r.event_id));
  const nowMs = Date.now();

  const items: MemberEventHistoryItem[] = [];

  for (const eventId of involvedEventIds) {
    const ev = eventById.get(eventId);
    if (!ev || !eventMatchesAcademicYear(ev, resolvedAy.year)) continue;

    const roles: string[] = [];
    const activeSpoc = (spocRows ?? []).find((s) => s.event_id === eventId);
    const activeTeams = (teamRows ?? []).filter((t) => t.event_id === eventId);
    const histSpocs = assignHistoryRes.rows.filter(
      (h) => h.event_id === eventId && h.assignment_type === 'spoc'
    );
    const histTeams = assignHistoryRes.rows.filter(
      (h) => h.event_id === eventId && h.assignment_type === 'team_member'
    );

    if (activeSpoc) {
      roles.push(activeSpoc.is_primary ? 'Primary SPOC' : 'Event SPOC');
    } else if (histSpocs.length > 0) {
      roles.push('Former SPOC');
    }

    const squadMap = new Map<string, { code: string; isCoordinator: boolean; active: boolean }>();
    for (const tm of activeTeams) {
      squadMap.set(tm.team_code, {
        code: tm.team_code,
        isCoordinator: tm.is_coordinator,
        active: true,
      });
      roles.push(tm.is_coordinator ? `${tm.team_code} Coordinator` : `${tm.team_code} Squad`);
    }
    for (const h of histTeams) {
      if (!h.team_code || squadMap.has(h.team_code)) continue;
      squadMap.set(h.team_code, {
        code: h.team_code,
        isCoordinator: h.is_coordinator,
        active: false,
      });
      roles.push(`Former ${h.team_code}`);
    }

    const isOrganizing = Boolean(activeSpoc || activeTeams.length > 0 || histSpocs.length > 0 || histTeams.length > 0);
    const isAttending = regEventSet.has(eventId) || partAttMap.has(eventId);
    if (isAttending && !isOrganizing) {
      roles.push('Participant');
    }

    const involvementKind: MemberEventHistoryItem['involvementKind'] =
      isOrganizing && isAttending ? 'both' : isOrganizing ? 'organizing' : 'attending';

    const staffRec = staffAttMap.get(eventId);
    const partRec = partAttMap.get(eventId);
    const isUpcoming =
      ['published', 'ongoing', 'draft'].includes(ev.status) &&
      (!ev.starts_at || new Date(ev.starts_at).getTime() >= nowMs) &&
      ev.outcome !== 'conducted';

    let attendanceStatus: MemberEventHistoryItem['attendanceStatus'] = 'not_recorded';
    let checkedInAt: string | null = null;
    if (staffRec) {
      attendanceStatus = staffRec.status;
      checkedInAt = staffRec.checked_in_at;
    } else if (partRec) {
      attendanceStatus = 'checked_in';
      checkedInAt = partRec.checked_in_at;
    } else if (isUpcoming) {
      attendanceStatus = 'upcoming';
    }

    const evTasks = (taskRows ?? []).filter((t) => t.event_id === eventId);
    const cert = certMap.get(eventId);

    items.push({
      eventId,
      title: ev.title,
      slug: ev.slug,
      startsAt: ev.starts_at,
      endsAt: ev.ends_at,
      venue: ev.venue,
      posterUrl: getImageKitUrl(ev.poster_ref),
      status: ev.status,
      outcome: ev.outcome ?? null,
      involvementKind,
      roles: Array.from(new Set(roles)),
      isActiveAssignment: Boolean(activeSpoc || activeTeams.length > 0),
      hadRemovedAssignment:
        assignHistoryRes.rows.some((h) => h.event_id === eventId && h.action === 'removed') &&
        !(activeSpoc || activeTeams.length > 0),
      squads: Array.from(squadMap.values()),
      attendanceStatus,
      checkedInAt,
      tasksAssigned: evTasks.length,
      tasksApproved: evTasks.filter((t) => t.status === 'approved').length,
      certificate: cert
        ? {
            id: cert.id,
            code: cert.certificate_code,
            title: cert.title,
            issuedAt: cert.issued_at,
          }
        : null,
    });
  }

  return items.sort((a, b) => {
    if (!a.startsAt && !b.startsAt) return 0;
    if (!a.startsAt) return 1;
    if (!b.startsAt) return -1;
    return new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();
  });
});

export const getMemberContributions = cache(async (
  userId: string,
  academicYearParam?: string | null
): Promise<MemberContributionsPayload> => {
  const ayConfig = await getAcademicYearsConfig();
  const resolvedAy = resolveAcademicYearSelection(academicYearParam, ayConfig.years, ayConfig.currentCode);

  const {
    events,
    opTeams,
    spocRows,
    teamRows,
    assignHistoryRes: rawAssignHistory,
    staffAttRes: rawStaffAtt,
    taskRows: rawTasks,
    certRows: rawCerts,
  } = await getMemberRawBundle(userId);
  const assignHistoryRes = { ...rawAssignHistory, rows: rawAssignHistory.rows.slice(0, 40) };
  const staffAttRes = { ...rawStaffAtt, rows: rawStaffAtt.rows.slice(0, 20) };
  const taskRows = rawTasks.slice(0, 100);
  const certRows = rawCerts.slice(0, 30);

  const eventById = new Map(events.map((e) => [e.id, e]));
  const teamNameByCode = new Map((opTeams ?? []).map((t) => [t.code, t.name]));
  const scopedEventIds = new Set(
    events.filter((e) => eventMatchesAcademicYear(e, resolvedAy.year)).map((e) => e.id)
  );

  // Squad history aggregation
  const squadStats = new Map<
    string,
    { events: Set<string>; coordEvents: Set<string>; active: boolean }
  >();
  const ensureSquad = (code: string) => {
    let s = squadStats.get(code);
    if (!s) {
      s = { events: new Set(), coordEvents: new Set(), active: false };
      squadStats.set(code, s);
    }
    return s;
  };
  for (const tm of teamRows ?? []) {
    if (!scopedEventIds.has(tm.event_id)) continue;
    const s = ensureSquad(tm.team_code);
    s.events.add(tm.event_id);
    s.active = true;
    if (tm.is_coordinator) s.coordEvents.add(tm.event_id);
  }
  for (const h of assignHistoryRes.rows) {
    if (!scopedEventIds.has(h.event_id) || h.assignment_type !== 'team_member' || !h.team_code) continue;
    const s = ensureSquad(h.team_code);
    s.events.add(h.event_id);
    if (h.is_coordinator) s.coordEvents.add(h.event_id);
  }

  const squadHistory = Array.from(squadStats.entries())
    .map(([code, st]) => ({
      teamCode: code,
      teamName: teamNameByCode.get(code) ?? code,
      eventsCount: st.events.size,
      coordinatorEventsCount: st.coordEvents.size,
      isCurrentlyActive: st.active,
    }))
    .sort((a, b) => b.eventsCount - a.eventsCount);

  // Task breakdown
  const scopedTasks = (taskRows ?? []).filter((t) => scopedEventIds.has(t.event_id));
  const taskBreakdown = {
    approved: scopedTasks.filter((t) => t.status === 'approved').length,
    submitted: scopedTasks.filter((t) => t.status === 'submitted').length,
    inProgress: scopedTasks.filter((t) => t.status === 'in_progress').length,
    changesRequested: scopedTasks.filter((t) => t.status === 'changes_requested').length,
    todo: scopedTasks.filter((t) => t.status === 'todo').length,
    total: scopedTasks.length,
  };

  // Recent Activity Feed
  const activity: MemberActivityItem[] = [];

  for (const t of scopedTasks.slice(0, 12)) {
    const ev = eventById.get(t.event_id);
    activity.push({
      id: `task-${t.id}-${t.status}`,
      kind: t.status === 'approved' ? 'task_approved' : 'task_assigned',
      title: t.status === 'approved' ? `Task approved: ${t.title}` : `Task (${t.team_code}): ${t.title}`,
      detail: ev?.title ?? 'Event Workspace',
      href: `/workspace/events/${t.event_id}/tasks#task-${t.id}`,
      timestamp: t.status === 'approved' ? t.updated_at : t.created_at,
    });
  }

  for (const s of spocRows ?? []) {
    if (!scopedEventIds.has(s.event_id)) continue;
    const ev = eventById.get(s.event_id);
    activity.push({
      id: `spoc-${s.event_id}`,
      kind: 'spoc_assigned',
      title: s.is_primary ? 'Assigned as Primary Event SPOC' : 'Assigned as Event SPOC',
      detail: ev?.title ?? 'Event',
      href: `/workspace/events/${s.event_id}`,
      timestamp: s.created_at,
    });
  }

  for (const tm of teamRows ?? []) {
    if (!scopedEventIds.has(tm.event_id)) continue;
    const ev = eventById.get(tm.event_id);
    activity.push({
      id: `tm-${tm.event_id}-${tm.team_code}`,
      kind: 'squad_assigned',
      title: tm.is_coordinator
        ? `Appointed ${tm.team_code} Squad Coordinator`
        : `Joined ${teamNameByCode.get(tm.team_code) ?? tm.team_code}`,
      detail: ev?.title ?? 'Event',
      href: `/workspace/events/${tm.event_id}/teams`,
      timestamp: tm.created_at,
    });
  }

  for (const st of staffAttRes.rows) {
    if (!scopedEventIds.has(st.event_id) || st.status !== 'present') continue;
    const ev = eventById.get(st.event_id);
    activity.push({
      id: `att-${st.event_id}`,
      kind: 'attendance_verified',
      title: 'Staff Attendance Verified',
      detail: ev?.title ?? 'Event',
      href: `/workspace/events/${st.event_id}`,
      timestamp: st.checked_in_at ?? st.created_at,
    });
  }

  for (const c of certRows ?? []) {
    if (!scopedEventIds.has(c.event_id) && !timestampMatchesAcademicYear(c.issued_at, resolvedAy.year)) continue;
    const ev = eventById.get(c.event_id);
    activity.push({
      id: `cert-${c.id}`,
      kind: 'certificate_issued',
      title: `Certificate issued: ${c.title}`,
      detail: ev?.title ?? 'EDC Acropolis',
      href: '/portal/certificates',
      timestamp: c.issued_at,
    });
  }

  activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Upcoming events with member involvement
  const nowMs = Date.now();
  const spocSet = new Set((spocRows ?? []).map((s) => s.event_id));
  const teamByEvent = new Map<string, string[]>();
  for (const tm of teamRows ?? []) {
    const arr = teamByEvent.get(tm.event_id) ?? [];
    arr.push(tm.is_coordinator ? `${tm.team_code} Lead` : tm.team_code);
    teamByEvent.set(tm.event_id, arr);
  }

  const upcomingEvents = events
    .filter((e) => {
      if (!['published', 'ongoing'].includes(e.status)) return false;
      if (e.outcome === 'conducted' || e.outcome === 'cancelled' || e.outcome === 'not_conducted') return false;
      if (!e.starts_at) return true;
      const ref = e.ends_at ? new Date(e.ends_at).getTime() : new Date(e.starts_at).getTime();
      return ref >= nowMs;
    })
    .sort((a, b) => {
      if (!a.starts_at) return 1;
      if (!b.starts_at) return -1;
      return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
    })
    .slice(0, 6)
    .map((e) => {
      const involvements: string[] = [];
      if (spocSet.has(e.id)) involvements.push('SPOC');
      const squads = teamByEvent.get(e.id);
      if (squads && squads.length > 0) involvements.push(...squads);
      return {
        eventId: e.id,
        title: e.title,
        slug: e.slug,
        startsAt: e.starts_at,
        venue: e.venue,
        status: e.status,
        involvement: involvements.length > 0 ? involvements.join(' · ') : null,
      };
    });

  return {
    userId,
    academicYear: resolvedAy.key,
    recentActivity: activity.slice(0, 18),
    upcomingEvents,
    squadHistory,
    taskBreakdown,
  };
});

const getMemberHeaderContextCached = unstable_cache(
  async (userId: string): Promise<{
    id: string;
    fullName: string;
    role: AppRole;
    domain: string | null;
    designation: string | null;
    membershipStatus: string;
    avatarUrl: string | null;
    effectiveFrom: string | null;
  }> => {
    const admin = createAdminClient();
    const [{ data: prof }, { data: mems }] = await Promise.all([
      admin
        .from('profiles')
        .select('id, full_name, domain, designation, avatar_ref')
        .eq('id', userId)
        .maybeSingle(),
      admin
        .from('org_memberships')
        .select('role, status, effective_from, effective_until')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    const activeMem =
      (mems ?? []).find((m) => m.status === 'approved' && !m.effective_until) ??
      (mems ?? [])[0];

    return {
      id: userId,
      fullName: prof?.full_name?.trim() || 'Team Member',
      role: (activeMem?.role as AppRole) ?? 'core_team',
      domain: prof?.domain ?? null,
      designation: prof?.designation ?? null,
      membershipStatus: activeMem?.status ?? 'approved',
      avatarUrl: getImageKitUrl(prof?.avatar_ref ?? null),
      effectiveFrom: activeMem?.effective_from ?? null,
    };
  },
  ['member-header-context-v1'],
  { revalidate: 30, tags: [CACHE_TAGS.ORG_ROLES] }
);

export const getMemberHeaderContext = cache(async (userId: string) =>
  getMemberHeaderContextCached(userId)
);
