import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { returnPath } from '../../../../lib/auth/returnPath';
import { resolvePostLoginDestination } from '../../../../lib/auth/postLoginRoute';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ destination: '/account' });
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ destination: '/account' });
  }

  const { searchParams } = new URL(request.url);
  const nextParam = returnPath(searchParams.get('next'));
  const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const hasAal2 = mfaData?.currentLevel === 'aal2';

  const destination = await resolvePostLoginDestination(user.id, hasAal2, nextParam);
  return NextResponse.json({ destination });
}
