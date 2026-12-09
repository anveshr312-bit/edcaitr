import { type NextRequest } from 'next/server';
import { updateSession } from './src/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run session refresh middleware only on page navigations (skip static assets, API routes,
     * Next internals, icons, metadata routes, and media files).
     */
    '/((?!api/|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|sw\\.js|icon\\.png|apple-icon\\.png|opengraph-image\\.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|woff2?|ttf|ico)$).*)',
  ],
};
