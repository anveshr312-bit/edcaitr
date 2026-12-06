import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Clock, FileCheck2 } from 'lucide-react';
import { createClient } from '../../../lib/supabase/server';
import { getUserRole } from '../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../lib/analytics/serverAnalytics';
import ApplicationsClient from './ApplicationsClient';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function ApplicationsPage() {
  const supabase = await createClient();
  if (!supabase) redirect('/account');

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect('/account');

  const role = await getUserRole(user.id);
  if (role !== 'advisor' && role !== 'director') redirect('/account/dashboard');

  const isDirector = role === 'director';
  if (isDirector) {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      redirect('/account/mfa?required=1&next=/account/applications');
    }
  }

  const allowedTypes = isDirector
    ? ['advisor_application', 'core_team_application', 'promotion_nomination']
    : ['core_team_application'];

  const [identity, { data: applications }] = await Promise.all([
    getMemberHeaderContext(user.id),
    supabase
      .from('applications')
      .select(`
        id, application_type, status, statement, created_at,
        applicant_id,
        profiles!applicant_id (full_name, college, designation)
      `)
      .in('application_type', allowedTypes)
      .eq('status', 'pending')
      .is('reviewed_at', null)
      .order('created_at', { ascending: true }),
  ]);

  const normalized = (applications ?? []).map((app) => ({
    id: String(app.id),
    application_type: String(app.application_type),
    status: String(app.status),
    statement: app.statement ? String(app.statement) : null,
    created_at: String(app.created_at),
    applicant_id: String(app.applicant_id),
    profiles: Array.isArray(app.profiles) ? (app.profiles[0] ?? null) : (app.profiles ?? null),
  }));

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="mx-auto w-full max-w-[1080px] space-y-5">
        <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between pt-1">
          <div>
            <Link
              href="/workspace/team"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Core Team Roster</span>
            </Link>
            <div className="flex items-center gap-2 text-xs font-medium text-[#C51E2E] mb-1">
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>{isDirector ? 'Director Governance Review' : 'Advisor Governance Review'}</span>
            </div>
            <h1 className="m-0 font-display text-[32px] sm:text-[38px] font-medium leading-[1.08] tracking-[-0.03em] text-[#202020] dark:text-[#F4F3EF]">
              Approvals Queue
            </h1>
          </div>

          <div className="flex items-end gap-8">
            <div>
              <div className="font-display text-[34px] font-light leading-none tabular-nums text-[#C51E2E]">
                {normalized.length}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Pending Total</div>
            </div>
            <div>
              <div className="font-display text-[34px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                {normalized.filter((a) => a.application_type === 'core_team_application').length}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Core Team</div>
            </div>
            <div>
              <div className="font-display text-[34px] font-light leading-none tabular-nums text-[#202020] dark:text-[#F4F3EF]">
                {normalized.filter((a) => a.application_type === 'advisor_application').length}
              </div>
              <div className="mt-1 text-[11px] text-[#777570]">Advisors</div>
            </div>
          </div>
        </section>

        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <Clock className="h-4 w-4 text-[#C51E2E]" />
            <div>
              <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                Awaiting Governance Decision
              </h2>
              <p className="m-0 text-xs text-[#777570]">
                {normalized.length === 0
                  ? 'All applications have been reviewed'
                  : `${normalized.length} pending candidate review(s)`}
              </p>
            </div>
          </div>

          <ApplicationsClient applications={normalized} />
        </section>
      </div>
    </WorkspaceAmbientShell>
  );
}
