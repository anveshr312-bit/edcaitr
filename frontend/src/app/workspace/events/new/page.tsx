import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '../../../../lib/supabase/server';
import { getUserRole } from '../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../lib/analytics/serverAnalytics';
import NewEventClient from './NewEventClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function NewEventPage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (!['core_team', 'advisor', 'director'].includes(role)) {
    redirect('/account/dashboard');
  }

  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1');
    }
  }

  const [identity, { data: candidates }, { data: recentEvents }] = await Promise.all([
    getMemberHeaderContext(user.id),
    supabase.rpc('get_approved_spoc_candidates'),
    supabase
      .from('events')
      .select(
        'id, title, event_kind, venue, is_paid, fee_amount, upi_id, upi_qr_ref, max_capacity, summary, description, poster_ref, published_social_links'
      )
      .order('created_at', { ascending: false })
      .limit(15),
  ]);

  const allCandidates = candidates ?? [];
  const studentCandidates = allCandidates.filter(
    (c: { role: string }) => c.role !== 'director' && c.role !== 'advisor'
  );

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="mx-auto w-full max-w-[920px] space-y-5">
        <section className="pt-1">
          <Link
            href="/workspace/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF] no-underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Events Desk</span>
          </Link>
          <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.08] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
            Create New Event
          </h1>
          <p className="mt-1.5 mb-0 text-[13px] font-normal text-[#777570] dark:text-[#A39E96]">
            Configure event details, ticket pricing, capacity ceilings, and verified SPOC contacts
          </p>
        </section>

        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-7 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06]">
          <NewEventClient
            candidates={studentCandidates}
            leadCandidates={allCandidates}
            recentEvents={recentEvents ?? []}
            currentUserId={user.id}
          />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
