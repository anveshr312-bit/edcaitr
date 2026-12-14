import { Suspense } from 'react';
import type { Metadata } from 'next';
import {
  getPublicEvents,
  getPublicGalleryHighlights,
} from '../../lib/events/events';
import { getImageKitUrl } from '../../lib/media/imagekit';
import { createPageMetadata } from '../../lib/seo';
import { BreadcrumbStructuredData } from '../../components/StructuredData';
import { PublicEventsClient } from '../../components/events/PublicEventsClient';
import { CardGridSkeleton } from '../../components/ui/Skeleton';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = createPageMetadata({
  title: 'Events & Summits — Live Conclaves, Hackathons & Masterclasses',
  description:
    'Explore upcoming entrepreneurship summits, Kriyeta hackathons, PitchBiz investor arenas, past editions, highlights, and verified certificates hosted by EDC Acropolis in Indore.',
  path: '/events',
  keywords: [
    'EDC Acropolis events',
    'Startup events in Indore',
    'Entrepreneurship workshops in Indore',
    'E-Summit Conclave',
    'Kriyeta Hackathon',
    'PitchBiz Acropolis',
  ],
});

export default async function EventsPage() {
  const [rawEvents, highlights] = await Promise.all([
    getPublicEvents(true),
    getPublicGalleryHighlights(),
  ]);

  const events = rawEvents.map((ev) => ({
    ...ev,
    posterUrl: getImageKitUrl(ev.poster_ref, 720),
  }));

  return (
    <div className="w-full max-w-[1240px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-10 space-y-5 sm:space-y-10">
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', path: '/' },
          { name: 'Events & Summits', path: '/events' },
        ]}
      />

      {/* Header Band */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-10 shadow-xs relative">
        <div className="relative z-10 max-w-3xl space-y-2.5 sm:space-y-4">
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--color-2-mood)] leading-[1.12] m-0">
            Events &amp; Summits
          </h1>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-[56ch] m-0 line-clamp-2 sm:line-clamp-none">
            Discover live and upcoming student founder summits, past concluded
            conclaves, published event highlights, and your verified EDC
            Acropolis certificates.
          </p>
        </div>
      </section>

      <Suspense fallback={<CardGridSkeleton count={6} hasPoster />}>
        <PublicEventsClient events={events} highlights={highlights} />
      </Suspense>
    </div>
  );
}
