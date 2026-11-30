import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import { getUserRole } from '../../../../lib/auth/authorization';
import ManageEventClient from './ManageEventClient';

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
    <>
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

        {/* Sub-nav tabs - Smooth Touch-Scrollable Bar */}
        <div className="workspace-tabs-scroll pt-1 border-t border-[var(--border-hairline)]">
          {[
            { label: 'Overview', href: `/workspace/events/${id}` },
            { label: 'Operational Teams', href: `/workspace/events/${id}/teams` },
            { label: 'Task Board', href: `/workspace/events/${id}/tasks` },
            { label: 'Registrations', href: `/workspace/events/${id}/registrations` },
            { label: 'QR Check-in', href: `/workspace/events/${id}/checkin` },
            { label: 'Highlights & Closure', href: `/workspace/events/${id}/closure` },
          ].map(({ label, href }) => {
            const isActive = href === `/workspace/events/${id}`;
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center justify-center px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all min-h-[38px] ${
                  isActive
                    ? 'bg-[#C01E30] text-white shadow-xs'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)]'
                }`}
              >
                {label}
              </Link>
            );
          })}
          {event.status !== 'draft' && (
            <Link
              href={`/events/${event.slug}`}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap text-[#C01E30] bg-[#C01E30]/10 border border-[#C01E30]/20 min-h-[38px] hover:bg-[#C01E30]/20 transition-all"
            >
              Public Page →
            </Link>
          )}
        </div>
      </div>

      <div className="mt-4 sm:mt-6">
        <ManageEventClient
          event={event}
          initialSpocs={normalizedSpocs}
          initialGuests={guests ?? []}
          candidates={studentCandidates}
        />
      </div>
    </>
  );
}
