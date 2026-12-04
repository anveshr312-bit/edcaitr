import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import { getUserRole } from '../../../../lib/auth/authorization';
import ManageEventClient from './ManageEventClient';
import EventSubNav from '../../../../components/workspace/EventSubNav';

export const dynamic = 'force-dynamic';

export default async function ManageEventPage({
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

  const [{ data: event }, { data: spocs }, { data: guests }, { data: candidates }] = await Promise.all([
    supabase.from('events').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('event_spocs')
      .select('user_id, is_primary, profiles!user_id(full_name, designation)')
      .eq('event_id', id),
    supabase.from('event_guests').select('*').eq('event_id', id).order('display_order'),
    supabase.rpc('get_approved_spoc_candidates'),
  ]);

  if (!event) notFound();

  // Enforce governance: Advisors and Directors are not student operators; exclude them from SPOC assignment
  const studentCandidates = ((candidates as { id: string; full_name: string; designation: string | null; role: string }[]) ?? []).filter(
    (c) => c.role !== 'director' && c.role !== 'advisor'
  );

  const normalizedSpocs = (spocs ?? []).map((s) => {
    const p = Array.isArray(s.profiles) ? (s.profiles[0] ?? null) : (s.profiles ?? null);
    return {
      user_id: String(s.user_id),
      is_primary: Boolean(s.is_primary),
      full_name: p?.full_name ? String(p.full_name) : 'Unnamed',
      designation: p?.designation ? String(p.designation) : null,
    };
  });

  const STATUS_COLOR: Record<string, string> = {
    draft: 'rgba(251,249,245,0.4)',
    published: 'rgba(21,128,61,0.9)',
    ongoing: 'var(--color-3-accent-personality)',
    closed: 'rgba(251,249,245,0.4)',
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3.5 py-4 sm:px-6 sm:py-8">
      {/* Sleek Header Card */}
      <div className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--accent-tint)] border border-[#C01E30]/20 text-[11px] font-semibold text-[var(--color-3-accent-personality)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-3-accent-personality)]" />
            <span><Link href="/workspace/events" className="hover:underline">Events</Link> / Manage</span>
          </div>

          <span
            style={{
              background: STATUS_COLOR[event.status] ?? 'var(--surface-subtle)',
              color: '#fff',
            }}
            className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase shadow-xs shrink-0"
          >
            {event.status}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-4">
          {event.title}
        </h1>

        {/* Unified, sleek, non-wrapping horizontal scroll tabs */}
        <EventSubNav eventId={id} slug={event.status !== 'draft' ? event.slug : undefined} />
      </div>

      <div className="mt-4 sm:mt-6">
        <ManageEventClient
          event={event}
          initialSpocs={normalizedSpocs}
          initialGuests={guests ?? []}
          candidates={studentCandidates}
        />
      </div>
    </div>
  );
}
