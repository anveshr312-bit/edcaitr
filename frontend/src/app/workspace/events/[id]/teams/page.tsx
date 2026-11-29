import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/server';
import { getUserRole } from '../../../../../lib/auth/authorization';
import EventTeamsClient from './EventTeamsClient';

export const dynamic = 'force-dynamic';

export default async function EventTeamsPage({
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

  const [{ data: event }, { data: teams }, { data: members }, { data: candidates }, { data: canManage }, { data: spocs }] =
    await Promise.all([
      supabase.from('events').select('id, title').eq('id', id).maybeSingle(),
      supabase.from('operational_teams').select('code, name, description, display_order').order('display_order'),
      supabase
        .from('event_team_members')
        .select('id, user_id, team_code, is_coordinator, profiles!user_id(full_name, designation)')
        .eq('event_id', id),
      supabase.rpc('get_approved_spoc_candidates'),
      supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: user.id }),
      supabase
        .from('event_spocs')
        .select('id, user_id, is_primary, profiles!user_id(full_name, designation)')
        .eq('event_id', id),
    ]);

  if (!event) notFound();

  // Enforce governance: Advisors and Directors are not student operators; exclude them from team candidate assignment
  const studentCandidates = ((candidates as { id: string; full_name: string; designation: string | null; role: string }[]) ?? []).filter(
    (c) => c.role !== 'director' && c.role !== 'advisor'
  );

  const normalizedMembers = (members ?? []).map((m) => {
    const p = Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null);
    return {
      id: String(m.id),
      user_id: String(m.user_id),
      team_code: String(m.team_code),
      is_coordinator: Boolean(m.is_coordinator),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed Member',
      designation: p?.designation ? String(p.designation) : null,
    };
  });

  const normalizedSpocs = (spocs ?? []).map((s) => {
    const p = Array.isArray(s.profiles) ? (s.profiles[0] ?? null) : (s.profiles ?? null);
    return {
      id: String(s.id),
      user_id: String(s.user_id),
      is_primary: Boolean(s.is_primary),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed SPOC',
      designation: p?.designation ? String(p.designation) : null,
    };
  });

  return (
    <>
      {/* Light header card */}
      <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-panel)', padding: 'clamp(24px, 3.5vw, 36px)', margin: 0 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px', borderRadius: 'var(--radius-control)', background: 'var(--accent-tint)', border: '1px solid rgba(192,30,48,0.2)', marginBottom: 10 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-3-accent-personality)' }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-3-accent-personality)' }}>
            <Link href={`/workspace/events/${id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{event.title}</Link> / Teams
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: 'clamp(1.4rem, 2.6vw, 2rem)', fontWeight: 700, color: 'var(--text-primary)' }}>Operational Teams & Task Allocation</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
              {normalizedMembers.length} member{normalizedMembers.length !== 1 ? 's' : ''} assigned across squads · {normalizedSpocs.length} SPOC{normalizedSpocs.length !== 1 ? 's' : ''}.
            </p>
          </div>
          {canManage && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a
                href={`/api/events/${id}/exports/task-allocation?format=xlsx`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-control)',
                  background: 'rgba(22, 101, 52, 0.1)',
                  border: '1px solid rgba(22, 101, 52, 0.3)',
                  color: '#15803d',
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Export Excel (.xlsx)
              </a>
              <a
                href={`/api/events/${id}/exports/task-allocation?format=pdf`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-control)',
                  background: 'rgba(192, 30, 48, 0.1)',
                  border: '1px solid rgba(192, 30, 48, 0.3)',
                  color: 'var(--color-3-accent-personality)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M9 15h6" />
                  <path d="M9 11h6" />
                </svg>
                Export PDF (.pdf)
              </a>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <Link href={`/workspace/events/${id}`} style={{ padding: '6px 14px', borderRadius: 'var(--radius-control)', background: 'var(--surface-subtle)', color: 'var(--text-secondary)', border: '1px solid var(--border-hairline)', textDecoration: 'none', fontSize: 13 }}>Overview</Link>
          <Link href={`/workspace/events/${id}/tasks`} style={{ padding: '6px 14px', borderRadius: 'var(--radius-control)', background: 'var(--surface-subtle)', color: 'var(--text-secondary)', border: '1px solid var(--border-hairline)', textDecoration: 'none', fontSize: 13 }}>Task Board</Link>
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <EventTeamsClient
          eventId={id}
          teams={teams ?? []}
          initialMembers={normalizedMembers}
          initialSpocs={normalizedSpocs}
          candidates={studentCandidates}
          canManage={Boolean(canManage)}
        />
      </div>
    </>
  );
}
