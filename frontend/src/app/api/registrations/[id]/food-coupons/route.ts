import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext } from '@/lib/auth/authorization';
import {
  generateCouponsForRegistration,
  parseEventFoodConfig,
} from '@/lib/events/foodCoupons';
import { getRedemptionsForRegistration } from '@/lib/events/foodCouponsServer';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: registrationId } = await params;
  const ctx = await getUserContext();

  if (!ctx) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: reg, error: regErr } = await admin
    .from('registrations')
    .select(`
      id, user_id, event_id, status,
      events(id, title, published_social_links),
      profiles:user_id(full_name)
    `)
    .eq('id', registrationId)
    .single();

  if (regErr || !reg) {
    return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
  }

  // Authorization: user must be registration owner or admin
  if (reg.user_id !== ctx.id && !['director', 'advisor', 'core_team'].includes(ctx.role)) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const event = Array.isArray(reg.events) ? reg.events[0] : reg.events;
  if (!event) {
    return NextResponse.json(
      { coupons: [] },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  }

  const foodConfig = parseEventFoodConfig(event);
  if (!foodConfig.enabled) {
    return NextResponse.json(
      { coupons: [] },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  }

  const participantName = Array.isArray(reg.profiles)
    ? reg.profiles[0]?.full_name
    : (reg.profiles as { full_name?: string } | null)?.full_name || 'Attendee';

  const redemptions = await getRedemptionsForRegistration(event.id, registrationId);

  const coupons = generateCouponsForRegistration({
    eventId: event.id,
    eventTitle: event.title,
    registrationId,
    userId: reg.user_id,
    participantName,
    config: foodConfig,
    redemptions,
  });

  return NextResponse.json(
    { coupons },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}
