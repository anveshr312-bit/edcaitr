import { NextResponse } from 'next/server';
import {
  requireStaffAnalyticsAuth,
  resolveMemberAnalyticsTarget,
} from '../../../../../lib/analytics/routeAuth';
import { getMemberEventHistory } from '../../../../../lib/analytics/serverAnalytics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireStaffAnalyticsAuth();
  if (auth instanceof NextResponse) return auth;

  const params = new URL(request.url).searchParams;
  const targetUserId = resolveMemberAnalyticsTarget(auth, params.get('userId'));
  if (targetUserId instanceof NextResponse) return targetUserId;

  const academicYear = params.get('academicYear');
  const events = await getMemberEventHistory(targetUserId, academicYear);

  return NextResponse.json(
    { userId: targetUserId, academicYear: academicYear ?? 'lifetime', events },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
