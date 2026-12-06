import type { Metadata } from 'next';
import { createPageMetadata } from '../../lib/seo';
import AboutClient from './AboutClient';

export const metadata: Metadata = createPageMetadata({
  title: 'About Us — Mission, Leadership & Incubation Hub',
  description: 'Learn about EDC Acropolis and the AIIH Foundation at Acropolis Group of Institutions, Indore, empowering student founders through mentorship, venture grants, and startup acceleration.',
  path: '/about',
  keywords: [
    'About EDC Acropolis',
    'AIIH Foundation Acropolis',
    'Acropolis Incubation Hub',
    'Student entrepreneurship mission Indore',
    'E-Cell objectives Acropolis',
  ],
});

export default function AboutPage() {
  return <AboutClient />;
}
