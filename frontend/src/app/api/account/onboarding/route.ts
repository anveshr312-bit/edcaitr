import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/auth/authorization';

export async function POST() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service unavailable.' }, { status: 503 });
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const defaultName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'User';

  const { data: existing } = await admin
    .from('profiles')
    .select('id, full_name')
    .eq('id', user.id)
    .maybeSingle();

  const payload = existing
    ? { id: user.id, onboarding_completed: true }
    : { id: user.id, full_name: defaultName, onboarding_completed: true };

  const { error: upsertErr } = await admin
    .from('profiles')
    .upsert(payload, { onConflict: 'id' });

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
