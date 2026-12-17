import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireWorkspacePageAuth } from '../../../../../lib/analytics/workspacePageAuth';
import { createAdminClient } from '../../../../../lib/auth/authorization';
import { getMemberHeaderContext } from '../../../../../lib/analytics/serverAnalytics';
import EventSubNav from '../../../../../components/workspace/EventSubNav';
import MailTemplateEditor from '../../../../../components/workspace/MailTemplateEditor';
import {
  WorkspaceAmbientShell,
  WorkspaceTopBar,
} from '../../../../../components/workspace/WorkspacePillNav';

export const dynamic = 'force-dynamic';

export default async function EventEmailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, supabase } = await requireWorkspacePageAuth();
  const admin = createAdminClient();

  const [identity, { data: event }, { data: canManage }, { data: designMember }] = await Promise.all([
    getMemberHeaderContext(userId),
    admin
      .from('events')
      .select('id, title, slug, status, venue, starts_at, event_kind, enabled_modules, email_templates')
      .eq('id', id)
      .maybeSingle(),
    supabase.rpc('can_manage_event', { p_event_id: id, p_user_id: userId }),
    admin
      .from('event_team_members')
      .select('id')
      .eq('event_id', id)
      .eq('user_id', userId)
      .eq('team_code', 'DESIGN')
      .maybeSingle(),
  ]);

  if (!event) notFound();

  const canEditEmailTemplates = Boolean(canManage || designMember);

  return (
    <WorkspaceAmbientShell>
      <WorkspaceTopBar
        userId={identity.id}
        fullName={identity.fullName}
        avatarUrl={identity.avatarUrl}
      />

      <div className="space-y-5">
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div>
            <Link
              href={`/workspace/events/${id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] no-underline mb-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{event.title}</span>
            </Link>
            <h1 className="m-0 font-display text-[26px] sm:text-[32px] font-medium leading-[1.12] tracking-[-0.025em] text-[#202020] dark:text-[#F4F3EF]">
              Email Templates
            </h1>
            <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96]">
              Customize ticket confirmation and certificate emails for this event
            </p>
          </div>

          <EventSubNav
            eventId={id}
            slug={event.status !== 'draft' ? event.slug : undefined}
            eventKind={event.event_kind}
            enabledModules={event.enabled_modules}
            canManage={Boolean(canManage)}
            canEditEmailTemplates={canEditEmailTemplates}
          />
        </section>

        {canEditEmailTemplates ? (
          <MailTemplateEditor
            event={{
              id: event.id,
              title: event.title,
              venue: event.venue,
              starts_at: event.starts_at,
            }}
            initialTemplates={event.email_templates}
          />
        ) : (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm font-medium text-amber-800 dark:text-amber-300">
            Only Event SPOCs, Advisors, Directors, or assigned Design &amp; Creatives (DESIGN) squad members can edit email templates for this event.
          </div>
        )}
      </div>
    </WorkspaceAmbientShell>
  );
}
