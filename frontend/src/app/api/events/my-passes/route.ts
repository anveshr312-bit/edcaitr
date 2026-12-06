import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ authenticated: false, registrations: [], certificates: [] });
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ authenticated: false, registrations: [], certificates: [] });
    }

    const [regRes, certRes] = await Promise.all([
      supabase
        .from('registrations')
        .select('id, status, payment_status, created_at, events(id, title, slug, starts_at, venue, poster_ref)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('certificates')
        .select('id, certificate_code, title, issued_at, event_id, events(title, slug)')
        .eq('user_id', user.id)
        .order('issued_at', { ascending: false }),
    ]);

    return NextResponse.json(
      {
        authenticated: true,
        registrations: regRes.data ?? [],
        certificates: certRes.data ?? [],
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json({ authenticated: false, registrations: [], certificates: [] });
  }
}
