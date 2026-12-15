import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { getSessionAuth, getUserRole } from '../../../../lib/auth/authorization';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createClient();

  if (!supabase) {
    return NextResponse.json(
      { error: 'Authentication service not configured' },
      { status: 503 }
    );
  }

  const sessionUser = await getSessionAuth();
  if (!sessionUser) {
    return NextResponse.json(
      { authenticated: false, user: null, role: 'participant', profile: null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const [role, { data: profile }] = await Promise.all([
    getUserRole(sessionUser.id),
    supabase
      .from('profiles')
      .select('full_name, avatar_ref, designation, college, bio, linkedin_url, domain')
      .eq('id', sessionUser.id)
      .maybeSingle(),
  ]);

  return NextResponse.json(
    {
      user: {
        id: sessionUser.id,
        email: sessionUser.email,
      },
      role: role ?? 'participant',
      profile: profile ?? null,
    },
    {
      headers: {
        'Cache-Control': 'private, max-age=15, stale-while-revalidate=30',
      },
    }
  );
}
