import { getBaseUrl, SITE_CONFIG } from '../lib/seo';

/**
 * Global Organization and WebSite JSON-LD Schema
 */
export function GlobalStructuredData() {
  const baseUrl = getBaseUrl();

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: SITE_CONFIG.legalName,
    alternateName: ['EDC Acropolis', 'E-Cell Acropolis', 'Acropolis E-Cell', 'Entrepreneurship Development Cell Acropolis'],
    url: baseUrl,
    logo: `${baseUrl}/edc-emblem-clean.png`,
    image: `${baseUrl}/og-image.png`,
    description: SITE_CONFIG.shortDescription,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Bypass Road, Manglia Square',
      addressLocality: SITE_CONFIG.institution.city,
      addressRegion: SITE_CONFIG.institution.state,
      postalCode: SITE_CONFIG.institution.postalCode,
      addressCountry: 'IN',
    },
    parentOrganization: {
      '@type': 'CollegeOrUniversity',
      name: SITE_CONFIG.institution.name,
      url: 'https://aitr.ac.in',
    },
    memberOf: {
      '@type': 'Organization',
      name: SITE_CONFIG.institution.incubationPartner,
    },
    sameAs: [
      SITE_CONFIG.social.instagram,
      SITE_CONFIG.social.linkedin,
    ],
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_CONFIG.name,
    alternateName: 'Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore',
    url: baseUrl,
    description: SITE_CONFIG.shortDescription,
    publisher: {
      '@type': 'EducationalOrganization',
      name: SITE_CONFIG.legalName,
    },
    inLanguage: 'en-IN',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema).replace(/</g, '\\u003c') }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema).replace(/</g, '\\u003c') }}
      />
    </>
  );
}

/**
 * BreadcrumbList Schema Component
 */
export function BreadcrumbStructuredData({
  items,
}: {
  items: { name: string; path: string }[];
}) {
  const baseUrl = getBaseUrl();

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${baseUrl}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
    />
  );
}

interface EventSchemaProps {
  id: string;
  title: string;
  slug: string;
  summary?: string | null;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  venue?: string | null;
  isPaid?: boolean | null;
  feeAmount?: number | null;
  bannerUrl?: string | null;
  status?: string | null;
  registrationOpen?: boolean;
}

/**
 * Event JSON-LD Schema for Published Events
 */
export function EventStructuredData({ event }: { event: EventSchemaProps }) {
  const baseUrl = getBaseUrl();
  const eventUrl = `${baseUrl}/events/${event.slug}`;
  const banner = event.bannerUrl || `${baseUrl}/og-image.png`;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description || event.summary || event.title,
    url: eventUrl,
    image: [banner],
    ...(event.startsAt && { startDate: event.startsAt }),
    ...(event.endsAt && { endDate: event.endsAt }),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus:
      event.status === 'cancelled'
        ? 'https://schema.org/EventCancelled'
        : 'https://schema.org/EventScheduled',
    location: {
      '@type': 'Place',
      name: event.venue || `${SITE_CONFIG.institution.name}, Indore`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Bypass Road, Manglia Square',
        addressLocality: SITE_CONFIG.institution.city,
        addressRegion: SITE_CONFIG.institution.state,
        postalCode: SITE_CONFIG.institution.postalCode,
        addressCountry: 'IN',
      },
    },
    organizer: {
      '@type': 'EducationalOrganization',
      name: SITE_CONFIG.name,
      url: baseUrl,
    },
    offers: event.registrationOpen ? {
      '@type': 'Offer',
      price: event.isPaid && event.feeAmount ? event.feeAmount : '0',
      priceCurrency: 'INR',
      url: eventUrl,
    } : undefined,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
    />
  );
}
