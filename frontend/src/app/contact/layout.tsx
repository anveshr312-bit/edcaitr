import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { createPageMetadata } from '../../lib/seo';
import { BreadcrumbStructuredData } from '../../components/StructuredData';

export const metadata: Metadata = createPageMetadata({
  title: 'Contact & Partnerships — Connect With EDC Acropolis',
  description: 'Get in touch with the Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore for startup incubation, event sponsorships, or campus partnerships.',
  path: '/contact',
  keywords: [
    'Contact EDC Acropolis',
    'EDC Acropolis office',
    'Sponsor E-Summit Indore',
    'Startup incubation inquiry Indore',
    'Acropolis Group of Institutions Manglia Square contact',
  ],
});

export default function ContactLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact' },
        ]}
      />
      {children}
    </>
  );
}
