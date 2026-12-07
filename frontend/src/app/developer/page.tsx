import type { Metadata } from 'next';
import DeveloperShowcase from '../../components/developer/DeveloperShowcase';
import { createPageMetadata } from '../../lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'Behind the Pixels — Website Developer',
  description:
    'Interactive 3D developer showcase behind the EDC Acropolis web platform — designed and developed by Anvesh Rathore.',
  path: '/developer',
  keywords: [
    'EDC Acropolis Developer',
    'Anvesh Rathore',
    'EDC AITR Website Developer',
    'Behind the Pixels EDC Acropolis',
  ],
});

export default function DeveloperPage() {
  return <DeveloperShowcase />;
}
