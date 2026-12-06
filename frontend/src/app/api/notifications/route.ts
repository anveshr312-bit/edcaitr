import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../lib/auth/authorization';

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
    // Handle Feb 29 in non-leap years gracefully as Feb 28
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

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Fetch latest cell-wide announcements (publicly accessible)
  const { data: rawAnnouncements } = await supabase
    .from('announcements')
    .select('id, title, body, created_at, event_id')
    .order('created_at', { ascending: false })
    .limit(20);

  const announcements = (rawAnnouncements ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    createdAt: a.created_at,
    eventId: a.event_id,
  }));

  // If not logged in, return cell announcements only
  if (!user) {
    return NextResponse.json({
      role: 'guest',
      announcements,
      notifications: [],
    });
  }

  const role = await getUserRole(user.id);
  const notifications: NotificationItem[] = [];

  try {
    // 2. Role-specific personalized notifications
    if (role === 'director' || role === 'advisor') {
      const { data: pendingApps } = await supabase
        .from('applications')
        .select('id, desired_role, created_at, profiles!user_id(full_name)')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(5);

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

      // Upcoming & Today Team Birthdays (visible to Core Team, Advisors & Directors)
      try {
        const admin = createAdminClient();
        const { data: memberDobs } = await admin
          .from('org_memberships')
          .select('user_id, role, profiles!user_id(full_name, designation, date_of_birth)')
          .in('role', ['core_team', 'advisor', 'director'])
          .eq('status', 'approved')
          .is('effective_until', null);

        const istYear = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 4);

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
            notifications.push({
              id: `bday-${m.user_id}-${istYear}`,
              title: `Today is ${name}'s Birthday!`,
              description: `${roleText} · Celebrate with them and send your wishes today (${info.displayDate}).`,
              category: 'birthday',
              href: m.role === 'director' ? '/workspace' : '/workspace/team',
              timestamp: new Date().toISOString(),
              unread: true,
            });
          } else {
            notifications.push({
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
      } catch {
        // Non-fatal if date_of_birth column is not migrated yet
      }
    }

    if (role === 'core_team' || role === 'director' || role === 'advisor') {
      // Check tasks assigned to user
      const { data: assignedTasks } = await supabase
        .from('tasks')
        .select('id, title, status, event_id, events!event_id(title)')
        .eq('assignee_id', user.id)
        .neq('status', 'done')
        .limit(5);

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

      // Check recent task discussion comments and mentions
      const { data: recentComments } = await supabase
        .from('task_comments')
        .select(`
          id, body, created_at, task_id,
          author:profiles!author_id(full_name),
          task:tasks!task_id(title, event_id, assignee_id)
        `)
        .neq('author_id', user.id)
        .order('created_at', { ascending: false })
        .limit(6);

      if (recentComments && recentComments.length > 0) {
        const { data: myProfile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user.id)
          .single();

        const myFirstName = myProfile?.full_name?.split(' ')[0]?.toLowerCase() ?? '';

        recentComments.forEach((c) => {
          const author = Array.isArray(c.author) ? c.author[0] : c.author;
          const task = Array.isArray(c.task) ? c.task[0] : c.task;
          const authorName = author?.full_name ?? 'A teammate';
          const taskTitle = task?.title ?? 'Task';
          const isMentioned = myFirstName && c.body.toLowerCase().includes(`@${myFirstName}`);
          const isMyTask = task?.assignee_id === user.id;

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

      // Upcoming & Today Team Birthdays (visible to Core Team, Advisors & Directors)
      try {
        const admin = createAdminClient();
        const { data: memberDobs } = await admin
          .from('org_memberships')
          .select('user_id, role, profiles!user_id(full_name, designation, date_of_birth)')
          .in('role', ['core_team', 'advisor', 'director'])
          .eq('status', 'approved')
          .is('effective_until', null);

        const istYear = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 4);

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
            notifications.push({
              id: `bday-${m.user_id}-${istYear}`,
              title: `Today is ${name}'s Birthday!`,
              description: `${roleText} · Celebrate with them and send your wishes today (${info.displayDate}).`,
              category: 'birthday',
              href: m.role === 'director' ? '/workspace' : '/workspace/team',
              timestamp: new Date().toISOString(),
              unread: true,
            });
          } else {
            notifications.push({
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
      } catch {
        // Non-fatal if date_of_birth column is not migrated yet
      }
    }

    // Participant notifications (registered upcoming passes)
    const { data: regEvents } = await supabase
      .from('registrations')
      .select('id, status, created_at, events!event_id(id, title, starts_at)')
      .eq('user_id', user.id)
      .eq('status', 'confirmed')
      .order('created_at', { ascending: false })
      .limit(3);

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
    // Non-fatal fallback for table existence
  }

  return NextResponse.json({
    role,
    announcements,
    notifications,
  });
}
