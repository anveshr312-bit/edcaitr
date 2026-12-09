import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { unstable_cache } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getSessionAuth, getUserRole } from '../../../lib/auth/authorization';
import { CACHE_TAGS } from '../../../lib/cache/tags';
import { withSingleFlightCache } from '../../../lib/cache/singleFlight';

export const dynamic = 'force-dynamic';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  category: 'system' | 'recruitment' | 'task' | 'message' | 'event' | 'birthday';
  href: string;
  timestamp: string;
  unread: boolean;
}

function daysUntilNextBirthday(dobIso: string): { days: number; displayDate: string } | null {
  const parts = dobIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return null;
  const [, month, day] = parts;

  const istNowStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [ny, nm, nd] = istNowStr.split('-').map(Number);
  const todayUtc = Date.UTC(ny, nm - 1, nd);

  const safeTarget = (year: number) => {
    const d = new Date(Date.UTC(year, month - 1, day));
    if (month === 2 && day === 29 && d.getUTCMonth() !== 1) {
      return Date.UTC(year, 1, 28);
    }
    return d.getTime();
  };

  let target = safeTarget(ny);
  if (target < todayUtc) {
    target = safeTarget(ny + 1);
  }
  const days = Math.round((target - todayUtc) / 86_400_000);
  const displayDate = new Date(target).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return { days, displayDate };
}

const getCachedAnnouncements = unstable_cache(
  async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return [];
    const sb = createSupabaseClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await sb
      .from('announcements')
      .select('id, title, body, created_at, event_id')
      .order('created_at', { ascending: false })
      .limit(20);
    return (data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      createdAt: a.created_at,
      eventId: a.event_id,
    }));
  },
  ['public-announcements-v1'],
  { revalidate: 45, tags: [CACHE_TAGS.NOTIFICATIONS] }
);

const getCachedStaffBirthdays = unstable_cache(
  async (): Promise<NotificationItem[]> => {
    try {
      const admin = createAdminClient();
      const { data: memberDobs } = await admin
        .from('org_memberships')
        .select('user_id, role, profiles!user_id(full_name, designation, date_of_birth)')
        .in('role', ['core_team', 'advisor', 'director'])
        .eq('status', 'approved')
        .is('effective_until', null);

      const istYear = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 4);
      const out: NotificationItem[] = [];

      for (const m of memberDobs ?? []) {
        const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        const dob = prof?.date_of_birth ? String(prof.date_of_birth) : null;
        if (!dob) continue;
        const info = daysUntilNextBirthday(dob);
        if (!info || info.days > 7) continue;

        const name = prof?.full_name ? String(prof.full_name) : 'A teammate';
        const roleText = prof?.designation
          ? String(prof.designation)
          : String(m.role).replace('_', ' ');

        if (info.days === 0) {
          out.push({
            id: `bday-${m.user_id}-${istYear}`,
            title: `Today is ${name}'s Birthday!`,
            description: `${roleText} · Celebrate with them and send your wishes today (${info.displayDate}).`,
            category: 'birthday',
            href: m.role === 'director' ? '/workspace' : '/workspace/team',
            timestamp: new Date().toISOString(),
            unread: true,
          });
        } else {
          out.push({
            id: `bday-up-${m.user_id}-${istYear}`,
            title: `Upcoming Birthday: ${name}`,
            description: `${info.displayDate} (${info.days === 1 ? 'Tomorrow' : `in ${info.days} days`}) · ${roleText}`,
            category: 'birthday',
            href: m.role === 'director' ? '/workspace' : '/workspace/team',
            timestamp: new Date().toISOString(),
            unread: info.days <= 2,
          });
        }
      }
      return out;
    } catch {
      return [];
    }
  },
  ['staff-birthdays-v1'],
  { revalidate: 600, tags: [CACHE_TAGS.TEAM, CACHE_TAGS.NOTIFICATIONS] }
);

export async function GET() {
  const [cookieStore, announcements] = await Promise.all([
    cookies(),
    withSingleFlightCache('public-announcements', 30_000, () => getCachedAnnouncements()),
  ]);

  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));

  if (!hasAuthCookie) {
    return NextResponse.json(
      {
        role: 'guest',
        announcements,
        notifications: [],
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const sessionUser = await getSessionAuth();

  if (!sessionUser) {
    return NextResponse.json(
      {
        role: 'guest',
        announcements,
        notifications: [],
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      }
    );
  }

  const role = await getUserRole(sessionUser.id);
  const notifications: NotificationItem[] = [];
  const isStaff = role === 'core_team' || role === 'director' || role === 'advisor';
  const isLeadership = role === 'director' || role === 'advisor';

  try {
    const [
      pendingAppsRes,
      assignedTasksRes,
      recentCommentsRes,
      myProfileRes,
      staffBirthdays,
      regEventsRes,
      userNotifsRes,
    ] = await Promise.all([
        isLeadership
          ? supabase
              .from('applications')
              .select('id, desired_role, created_at, profiles!user_id(full_name)')
              .eq('status', 'pending')
              .order('created_at', { ascending: false })
              .limit(5)
          : Promise.resolve({ data: null }),
        isStaff
          ? supabase
              .from('tasks')
              .select('id, title, status, event_id, events!event_id(title)')
              .eq('assignee_id', sessionUser.id)
              .neq('status', 'approved')
              .limit(5)
          : Promise.resolve({ data: null }),
        isStaff
          ? supabase
              .from('task_comments')
              .select(`
                id, body, created_at, task_id,
                author:profiles!author_id(full_name),
                task:tasks!task_id(title, event_id, assignee_id)
              `)
              .neq('author_id', sessionUser.id)
              .order('created_at', { ascending: false })
              .limit(6)
          : Promise.resolve({ data: null }),
        isStaff
          ? supabase.from('profiles').select('full_name').eq('id', sessionUser.id).maybeSingle()
          : Promise.resolve({ data: null }),
        isStaff
          ? withSingleFlightCache('staff-birthdays', 300_000, () => getCachedStaffBirthdays())
          : Promise.resolve([]),
        supabase
          .from('registrations')
          .select('id, status, created_at, events!event_id(id, title, starts_at)')
          .eq('user_id', sessionUser.id)
          .eq('status', 'confirmed')
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('user_notifications')
          .select('id, title, description, category, href, is_read, created_at')
          .eq('user_id', sessionUser.id)
          .order('created_at', { ascending: false })
          .limit(15),
      ]);

    const userNotifs = userNotifsRes.data;
    if (userNotifs && userNotifs.length > 0) {
      userNotifs.forEach((n) => {
        notifications.push({
          id: `unotif-${n.id}`,
          title: n.title,
          description: n.description,
          category: (n.category as NotificationItem['category']) || 'event',
          href: n.href || '/events?tab=certificates',
          timestamp: n.created_at,
          unread: !n.is_read,
        });
      });
    }

    const pendingApps = pendingAppsRes.data;
    if (pendingApps && pendingApps.length > 0) {
      pendingApps.forEach((app) => {
        const profile = Array.isArray(app.profiles) ? app.profiles[0] : app.profiles;
        const candidateName = profile?.full_name ?? 'Candidate';
        notifications.push({
          id: `app-${app.id}`,
          title: 'Recruitment Review Pending',
          description: `${candidateName} submitted an application for ${app.desired_role.replace('_', ' ')}.`,
          category: 'recruitment',
          href: '/account/applications',
          timestamp: app.created_at,
          unread: true,
        });
      });
    }

    const assignedTasks = assignedTasksRes.data;
    if (assignedTasks && assignedTasks.length > 0) {
      assignedTasks.forEach((t) => {
        const ev = Array.isArray(t.events) ? t.events[0] : t.events;
        notifications.push({
          id: `task-${t.id}`,
          title: 'Assigned Event Task',
          description: `Task "${t.title}" for ${ev?.title ?? 'Event'} requires your action.`,
          category: 'task',
          href: `/workspace/events/${t.event_id}/tasks#task-${t.id}`,
          timestamp: new Date().toISOString(),
          unread: t.status === 'todo',
        });
      });
    }

    const recentComments = recentCommentsRes.data;
    if (recentComments && recentComments.length > 0) {
      const myFirstName = myProfileRes.data?.full_name?.split(' ')[0]?.toLowerCase() ?? '';
      recentComments.forEach((c) => {
        const author = Array.isArray(c.author) ? c.author[0] : c.author;
        const task = Array.isArray(c.task) ? c.task[0] : c.task;
        const authorName = author?.full_name ?? 'A teammate';
        const taskTitle = task?.title ?? 'Task';
        const isMentioned = Boolean(myFirstName && c.body.toLowerCase().includes(`@${myFirstName}`));
        const isMyTask = task?.assignee_id === sessionUser.id;

        if (isMentioned || isMyTask) {
          notifications.push({
            id: `comment-${c.id}`,
            title: isMentioned ? `Mentioned in ${taskTitle}` : `New comment on ${taskTitle}`,
            description: `${authorName}: "${c.body.slice(0, 48)}…"`,
            category: 'task',
            href: `/workspace/events/${task?.event_id ?? ''}/tasks#task-${c.task_id}`,
            timestamp: c.created_at,
            unread: true,
          });
        }
      });
    }

    if (staffBirthdays.length > 0) {
      notifications.push(...staffBirthdays);
    }

    const regEvents = regEventsRes.data;
    if (regEvents && regEvents.length > 0) {
      regEvents.forEach((r) => {
        const ev = Array.isArray(r.events) ? r.events[0] : r.events;
        if (ev) {
          notifications.push({
            id: `reg-${r.id}`,
            title: 'Event Pass Confirmed',
            description: `Your gate ticket for ${ev.title} is active.`,
            category: 'event',
            href: `/portal/registrations/${r.id}`,
            timestamp: r.created_at,
            unread: false,
          });
        }
      });
    }
  } catch {
    // Non-fatal fallback
  }

  return NextResponse.json(
    {
      role,
      announcements,
      notifications,
    },
    {
      headers: {
        'Cache-Control': 'private, max-age=15, stale-while-revalidate=45',
      },
    }
  );
}

export async function PATCH(request: Request) {
  const sessionUser = await getSessionAuth();
  if (!sessionUser) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
  }

  let body: { id?: string; ids?: string[] } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const rawIds = [
    ...(typeof body.id === 'string' ? [body.id] : []),
    ...(Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === 'string') : []),
  ]
    .map((id) => id.replace(/^unotif-/, '').trim())
    .filter(Boolean);

  const nowIso = new Date().toISOString();
  let query = supabase
    .from('user_notifications')
    .update({ is_read: true, read_at: nowIso })
    .eq('user_id', sessionUser.id);

  if (rawIds.length > 0) {
    query = query.in('id', rawIds);
  } else {
    query = query.eq('is_read', false);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
