import { NextResponse } from 'next/server';
import { requireStaffAnalyticsAuth } from '../../../../../lib/analytics/routeAuth';
import { getOrganizationTrends } from '../../../../../lib/analytics/serverAnalytics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireStaffAnalyticsAuth();
  if (auth instanceof NextResponse) return auth;

  const academicYear = new URL(request.url).searchParams.get('academicYear');
  const data = await getOrganizationTrends(academicYear);

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
