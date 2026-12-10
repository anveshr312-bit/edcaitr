import { notFound } from 'next/navigation';
import { requireWorkspacePageAuth } from '../../../../../lib/analytics/workspacePageAuth';
import { getCachedActiveScannerEvents } from '../../../../../lib/workspace/lookups';
import CheckinClient from './CheckinClient';

export const dynamic = 'force-dynamic';

export default async function EventCheckinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireWorkspacePageAuth();

  const [{ data: event }, normalizedEvents] = await Promise.all([
    supabase.from('events').select('id, title, slug, google_sheet_id').eq('id', id).maybeSingle(),
    getCachedActiveScannerEvents(),
  ]);

  if (!event) notFound();

  return (
    <CheckinClient
      eventId={id}
      activeEvents={normalizedEvents}
      backHref={`/workspace/events/${id}`}
      backLabel={event.title}
    />
  );
}
