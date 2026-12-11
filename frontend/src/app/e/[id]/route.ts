import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/auth/authorization';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const admin = createAdminClient();
  const { data: event } = await admin
    .from('events')
    .select('slug')
    .eq('id', id)
    .maybeSingle();

  const targetPath = event?.slug ? `/events/${event.slug}` : '/events';
  return NextResponse.redirect(new URL(targetPath, request.url), 307);
}
