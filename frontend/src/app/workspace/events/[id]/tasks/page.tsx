import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import EventTasksClient from './EventTasksClient';

export const dynamic = 'force-dynamic';

export default async function EventTasksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  const [{ data: event }, { data: teams }, { data: tasks }, { data: members }, { data: canManage }] =
    await Promise.all([
      supabase.from('events').select('id, title').eq('id', id).maybeSingle(),
      supabase.from('operational_teams').select('code, name').order('display_order'),
      supabase
        .from('tasks')
        .select('id, team_code, title, brief, deliverable_spec, assignee_id, status, blocker_note, submission_url, due_at')
        .eq('event_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('event_team_members')
        .select('user_id, team_code, profiles!user_id(full_name)')
        .eq('event_id', id),
      supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: user.id }),
    ]);

  if (!event) notFound();

  const assignees = Array.from(
    new Map(
      (members ?? []).map((m) => {
        const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
        return [
          String(m.user_id),
          { id: String(m.user_id), full_name: p?.full_name ? String(p.full_name) : 'Unnamed' },
        ];
      })
    ).values()
  );

  const openCount = (tasks ?? []).filter(t => t.status !== 'approved').length;
  const blockedCount = (tasks ?? []).filter(t => t.blocker_note).length;

  return (
    <>
      {/* Light header card */}
      <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-panel)', padding: 'clamp(24px, 3.5vw, 36px)', margin: 0 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px', borderRadius: 'var(--radius-control)', background: 'var(--accent-tint)', border: '1px solid rgba(192,30,48,0.2)', marginBottom: 10 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-3-accent-personality)' }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-3-accent-personality)' }}>
            <Link href={`/workspace/events/${id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{event.title}</Link> / Task Board
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.4rem, 2.6vw, 2rem)', fontWeight: 700, color: 'var(--text-primary)' }}>Task Board</h1>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1, color: 'var(--text-primary)' }}>{openCount}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Open</div>
            </div>
            {blockedCount > 0 && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1, color: 'var(--color-3-accent-personality)' }}>{blockedCount}</div>
                <div style={{ fontSize: 11, color: 'var(--color-3-accent-personality)' }}>Blocked</div>
              </div>
            )}
          </div>
        </div>
        {/* Sub-nav & Export Actions - Touch-friendly scrollable */}
        <div className="workspace-tabs-scroll" style={{ marginTop: 16 }}>
          <Link href={`/workspace/events/${id}`} style={{ padding: '8px 14px', borderRadius: 'var(--radius-control)', background: 'var(--surface-subtle)', color: 'var(--text-secondary)', border: '1px solid var(--border-hairline)', textDecoration: 'none', fontSize: 13, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>Overview</Link>
          <Link href={`/workspace/events/${id}/teams`} style={{ padding: '8px 14px', borderRadius: 'var(--radius-control)', background: 'var(--surface-subtle)', color: 'var(--text-secondary)', border: '1px solid var(--border-hairline)', textDecoration: 'none', fontSize: 13, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>Manage Allocations & Teams</Link>
          {canManage && (
            <>
              <a
                href={`/api/events/${id}/exports/task-allocation?format=xlsx`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-control)',
                  background: 'rgba(22, 101, 52, 0.1)',
                  border: '1px solid rgba(22, 101, 52, 0.3)',
                  color: '#15803d',
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Task Allocation (.xlsx)
              </a>
              <a
                href={`/api/events/${id}/exports/task-allocation?format=pdf`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-control)',
                  background: 'rgba(192, 30, 48, 0.1)',
                  border: '1px solid rgba(192, 30, 48, 0.3)',
                  color: 'var(--color-3-accent-personality)',
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M9 15h6" />
                  <path d="M9 11h6" />
                </svg>
                Task Allocation (.pdf)
              </a>
            </>
          )}
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <EventTasksClient
          eventId={id}
          teams={teams ?? []}
          initialTasks={tasks ?? []}
          assignees={assignees}
          canManage={Boolean(canManage)}
        />
      </div>
    </>
  );
}
