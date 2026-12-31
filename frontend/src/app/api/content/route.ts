import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { CACHE_TAGS, invalidateCacheTags } from '../../../lib/cache/tags';
import { createAdminClient, getUserContext, requireRole } from '../../../lib/auth/authorization';
import { loadSiteContent, saveSiteContent } from '../../../lib/content/siteContent';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await loadSiteContent();
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    });
  } catch (err) {
    console.error('Error loading site content:', err);
    return NextResponse.json({ error: 'Unable to load website content' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getUserContext();
    const authErr = requireRole(ctx, 'core_team');
    if (authErr || !ctx) {
      return NextResponse.json(
        { error: authErr?.message ?? 'Authentication required.' },
        { status: authErr?.code === 'unauthenticated' ? 401 : 403 }
      );
    }

    if (ctx.role === 'core_team') {
      const admin = createAdminClient();
      const { data: prof, error: profErr } = await admin
        .from('profiles')
        .select('can_manage_cms')
        .eq('id', ctx.id)
        .maybeSingle();
      if (profErr || !prof?.can_manage_cms) {
        return NextResponse.json(
          { error: 'No-Code CMS access has not been granted to your account. Ask the Director to enable it.' },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid content payload' }, { status: 400 });
    }

    const result = await saveSiteContent(body as Record<string, unknown>, ctx.id);

    try {
      invalidateCacheTags(CACHE_TAGS.SITE_CONTENT);
      revalidatePath('/', 'layout');
      revalidatePath('/');
      revalidatePath('/about');
      revalidatePath('/contact');
      revalidatePath('/events');
    } catch {
      // Ignore revalidation errors outside request context
    }

    return NextResponse.json({
      ok: true,
      persistedTo: result.persistedTo,
      warning: result.warning,
      message: result.warning
        ? 'Saved locally. Apply migration 021_public_site_content.sql to persist across cloud deployments.'
        : 'Changes published live across the public website.',
      data: result.data,
    });
  } catch (err: unknown) {
    console.error('Failed to update site content:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
