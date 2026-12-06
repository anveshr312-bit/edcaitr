import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMemberProfileSummary } from '../../../lib/members/memberProfileData';
import { createClient } from '../../../lib/supabase/server';
import { getBaseUrl, SITE_CONFIG } from '../../../lib/seo';
import { MemberProfileBento } from '../../../components/members/MemberProfileBento';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const member = await getMemberProfileSummary(id);

  if (!member) notFound();
  const baseUrl = getBaseUrl();
  const title = `${member.fullName} (${member.designation ?? member.role.replace('_', ' ')}) | EDC Acropolis Member`;
  const description =
    member.bio ||
    `Verified member dossier, event contributions, and credentials at Entrepreneurship Development Cell of Acropolis Group of Institutions, Indore.`;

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
  const [member, supabase] = await Promise.all([
    getMemberProfileSummary(id),
    createClient(),
  ]);

  if (!member) notFound();

  let currentUserId: string | null = null;
  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      currentUserId = user?.id ?? null;
    } catch {}
  }

  return <MemberProfileBento member={member} isOwnProfile={currentUserId === member.id} />;
}
