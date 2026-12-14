import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '../../../lib/supabase/server';
import { returnPath } from '../../../lib/auth/returnPath';
import { resolvePostLoginDestination } from '../../../lib/auth/postLoginRoute';

function getRedirectBase(request: Request, origin: string): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  if (process.env.NODE_ENV !== 'development' && forwardedHost) {
    const proto = request.headers.get('x-forwarded-proto') ?? 'https';
    return `${proto}://${forwardedHost}`;
  }
  return origin;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const rawNext = returnPath(searchParams.get('next'));

  const redirectBase = getRedirectBase(request, origin);
  const supabase = await createClient();

  if (supabase) {
    let authenticated = false;

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) authenticated = true;
    }

    if (!authenticated && token_hash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash,
      });
      if (!error) authenticated = true;
    }

    if (authenticated) {
      if (type === 'recovery' || rawNext === '/account/reset-password') {
        return NextResponse.redirect(`${redirectBase}/account/reset-password`);
      }

      const { data: userRes } = await supabase.auth.getUser();
      const user = userRes?.user;
      if (user) {
        const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        const destination = await resolvePostLoginDestination(
          user.id,
          mfaData?.currentLevel === 'aal2',
          rawNext
        );
        return NextResponse.redirect(`${redirectBase}${destination}`);
      }

      return NextResponse.redirect(`${redirectBase}/`);
    }
  }

  return NextResponse.redirect(`${redirectBase}/account?error=auth_callback_failed`);
}
