import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMemberProfileSummary } from '../../../lib/members/memberProfileData';
import { getUserContext } from '../../../lib/auth/authorization';
import { getBaseUrl, SITE_CONFIG } from '../../../lib/seo';
import { MemberProfileBento } from '../../../components/members/MemberProfileBento';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const ctx = await getUserContext();
  const canView = Boolean(
    ctx && (ctx.id === id || ctx.role === 'advisor' || (ctx.role === 'director' && ctx.hasMfa))
  );
  const member = await getMemberProfileSummary(id, canView);

  if (!member) notFound();
  const baseUrl = getBaseUrl();
  const title = `${member.fullName} (${member.designation ?? member.role.replace('_', ' ')}) | EDC Acropolis Member`;
  const description =
    member.bio ||
    `Verified member profile and credentials at Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore.`;

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}/members/${encodeURIComponent(id)}`,
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}/members/${encodeURIComponent(id)}`,
      siteName: SITE_CONFIG.name,
      locale: 'en_IN',
      type: 'profile',
    },
  };
}

export default async function MemberPage({ params }: Props) {
  const { id } = await params;
  const ctx = await getUserContext();

  const isOwnProfile = Boolean(ctx && ctx.id === id);
  const canViewOtherDossier = Boolean(
    ctx && (ctx.role === 'advisor' || (ctx.role === 'director' && ctx.hasMfa))
  );
  const canViewPrivateDossier = isOwnProfile || canViewOtherDossier;

  const member = await getMemberProfileSummary(id, canViewPrivateDossier);
  if (!member) notFound();

  return (
    <MemberProfileBento
      member={member}
      isOwnProfile={isOwnProfile}
      canViewPrivateDossier={canViewPrivateDossier}
    />
  );
}
