import { NextResponse } from 'next/server';
import { requireStaffAnalyticsAuth } from '../../../../lib/analytics/routeAuth';
import { getAcademicYearsConfig } from '../../../../lib/analytics/serverAnalytics';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireStaffAnalyticsAuth();
  if (auth instanceof NextResponse) return auth;

  const config = await getAcademicYearsConfig();
  return NextResponse.json(
    {
      years: config.years,
      currentCode: config.currentCode,
      hasTable: config.hasTable,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
