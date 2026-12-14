import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient, getUserRole } from '../../../../lib/auth/authorization';

export async function DELETE() {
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

  const role = await getUserRole(user.id);
  const admin = createAdminClient();

  if (role === 'director') {
    const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaData?.currentLevel !== 'aal2') {
      return NextResponse.json(
        { error: 'Director account deletion requires MFA verification.' },
        { status: 403 }
      );
    }

    const { count } = await admin
      .from('org_memberships')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'director')
      .eq('status', 'approved')
      .is('effective_until', null);

    if ((count ?? 0) <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the sole remaining Director account.' },
        { status: 400 }
      );
    }
  }

  try {
    await admin.from('audit_log').insert({
      actor_id: user.id,
      event: 'account_self_deleted',
      target_id: user.id,
      target_type: 'user',
      detail: { role },
    });
  } catch {
    // Best-effort audit log
  }

  const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: 400 });
  }

  await supabase.auth.signOut().catch(() => {});
  return NextResponse.json({ ok: true });
}
