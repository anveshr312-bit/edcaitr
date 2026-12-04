"use client";

import { useState } from "react";
import { TeamRevealGrid, type TeamRevealMember } from "../ui/TeamRevealGrid";
import { MemberProfileModal, type ModalMemberProfile } from "../ui/MemberProfileModal";
import type { PublicTeamMember } from "../../lib/events/events";
import { getImageKitUrl } from "../../lib/media/imagekit";

interface Props {
  members: PublicTeamMember[];
}

export function AnchorsSection({ members }: Props) {
  const [selectedProfile, setSelectedProfile] = useState<ModalMemberProfile | null>(null);
  const [tierFilter, setTierFilter] = useState<"all" | "director" | "advisor" | "core_team">("all");

  const directorMembers = members.filter((m) => m.role === "director");
  const advisorMembers = members.filter((m) => m.role === "advisor");
  const coreTeamMembers = members.filter((m) => m.role === "core_team");

  const mapToReveal = (m: PublicTeamMember, isStudent = false): TeamRevealMember => {
    const imgUrl = m.avatar_ref ? getImageKitUrl(m.avatar_ref) || m.avatar_ref : undefined;
    return {
      id: m.id,
      name: m.full_name,
      role: isStudent ? "Core Team Member" : m.role === "director" ? "Director" : m.designation || "Faculty Advisor",
      expertise: m.bio || (isStudent ? "Student Coordinator · Core Team" : "Strategic & Institutional Leadership"),
      bio: m.bio || undefined,
      image: imgUrl,
      accent: "#C01E30",
      linkedinUrl: m.linkedin_url || undefined,
      tier: m.role,
    };
  };

  const handleMemberClick = (revealMember: TeamRevealMember) => {
    setSelectedProfile({
      id: revealMember.id,
      name: revealMember.name,
      role: revealMember.role,
      avatarUrl: revealMember.image,
      bio: revealMember.bio,
      designation: revealMember.role,
      linkedinUrl: revealMember.linkedinUrl,
      tier: revealMember.tier,
    });
  };

  const filterPills = [
    { id: "all" as const, label: `All (${members.length})` },
    ...(directorMembers.length > 0
      ? [{ id: "director" as const, label: `Directorate (${directorMembers.length})` }]
      : []),
    ...(advisorMembers.length > 0
      ? [{ id: "advisor" as const, label: `Advisors (${advisorMembers.length})` }]
      : []),
    ...(coreTeamMembers.length > 0
      ? [{ id: "core_team" as const, label: `Core Team (${coreTeamMembers.length})` }]
      : []),
  ];

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Compact Sticky Filter Pills (prevents excessive scrolling on mobile!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filterPills.map((pill) => {
          const active = tierFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTierFilter(pill.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? "bg-[#C01E30] border-[#C01E30] text-white"
                  : "bg-[var(--surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Directorate & Leadership */}
      {(tierFilter === "all" || tierFilter === "director") && directorMembers.length > 0 && (
        <TeamRevealGrid
          eyebrow="Executive Directorate"
          title="Directorate"
          description="Institutional oversight, governance, and foundational leadership of the Entrepreneurship Development Cell."
          members={directorMembers.map((m) => mapToReveal(m, false))}
          onMemberClick={handleMemberClick}
        />
      )}

      {/* Advisory Council */}
      {(tierFilter === "all" || tierFilter === "advisor") && advisorMembers.length > 0 && (
        <TeamRevealGrid
          eyebrow="Strategic Advisory Council"
          title="Faculty Advisors"
          description="Distinguished professors, institutional mentors, and incubation advisors guiding student venture builders."
          members={advisorMembers.map((m) => mapToReveal(m, false))}
          onMemberClick={handleMemberClick}
        />
      )}

      {/* Core Team */}
      {(tierFilter === "all" || tierFilter === "core_team") && coreTeamMembers.length > 0 && (
        <TeamRevealGrid
          eyebrow="Student Leadership & Execution"
          title="Core Team"
          description="The selected student coordinators steering summit production, ecosystem outreach, and campus venture initiatives."
          members={coreTeamMembers.map((m) => mapToReveal(m, true))}
          onMemberClick={handleMemberClick}
        />
      )}

      {/* Profile Detail Modal */}
      <MemberProfileModal member={selectedProfile} onClose={() => setSelectedProfile(null)} />
    </div>
  );
}

export default AnchorsSection;
