"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TeamRevealMember {
  id: string;
  name: string;
  role: string;
  expertise?: string;
  bio?: string;
  image?: string;
  imageAlt?: string;
  imagePosition?: string;
  accent?: string;
  linkedinUrl?: string;
  company?: string;
  tier?: "director" | "advisor" | "core_team";
}

export interface TeamRevealGridProps
  extends Omit<React.ComponentPropsWithoutRef<"section">, "title"> {
  eyebrow?: string;
  title?: string;
  description?: string;
  members?: readonly TeamRevealMember[];
  activeMemberId?: string | null;
  defaultActiveMemberId?: string | null;
  onActiveMemberChange?: (memberId: string | null) => void;
  onMemberClick?: (member: TeamRevealMember) => void;
  autoPlay?: boolean;
  rotationInterval?: number;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

function Portrait({ member, active }: { member: TeamRevealMember; active: boolean }) {
  const style = {
    "--team-accent": member.accent ?? "#C01E30",
  } as React.CSSProperties;

  return (
    <div
      style={style}
      className={cn(
        "relative h-full overflow-hidden rounded-xl bg-neutral-100 transition-all duration-300 dark:bg-neutral-900 border border-border/40",
        active && "border-[#C01E30]/60 ring-2 ring-[#C01E30]/20"
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 opacity-20 transition-opacity duration-300",
          active && "opacity-60"
        )}
        style={{
          background:
            "radial-gradient(circle at 68% 20%, color-mix(in srgb, var(--team-accent) 25%, transparent), transparent 45%)",
        }}
      />

      {member.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={member.image}
          alt={member.imageAlt ?? member.name}
          loading="lazy"
          draggable={false}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out",
            // NOTE: Grayscale intentionally REMOVED per user explicit instruction
            active ? "scale-105" : "scale-100"
          )}
          style={{ objectPosition: member.imagePosition ?? "center top" }}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 text-white font-bold text-2xl">
          <span className="w-14 h-14 rounded-full bg-[#C01E30]/20 text-[#C01E30] border border-[#C01E30]/30 flex items-center justify-center">
            {initials(member.name)}
          </span>
        </div>
      )}

      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/30 to-transparent transition-opacity duration-300",
          active ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}

export function TeamRevealGrid({
  eyebrow = "Institutional Leadership & Execution",
  title = "EDC ANCHORS",
  description = "The institutional leadership, strategic advisors, and student operators piloting Central India’s premier venture ecosystem.",
  members = [],
  activeMemberId,
  defaultActiveMemberId,
  onActiveMemberChange,
  onMemberClick,
  autoPlay = false,
  rotationInterval = 3200,
  className,
  ...props
}: TeamRevealGridProps) {
  const firstMemberId = members[0]?.id ?? null;
  const [internalActiveId, setInternalActiveId] = useState<string | null>(
    defaultActiveMemberId === undefined ? firstMemberId : defaultActiveMemberId
  );
  const [interacting, setInteracting] = useState(false);
  const isControlled = activeMemberId !== undefined;

  const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);
  const requestedActiveId = isControlled ? activeMemberId : internalActiveId;
  const resolvedActiveId =
    requestedActiveId && memberIds.has(requestedActiveId) ? requestedActiveId : firstMemberId;

  const selectMember = useCallback(
    (memberId: string | null) => {
      if (!isControlled) setInternalActiveId(memberId);
      onActiveMemberChange?.(memberId);
    },
    [isControlled, onActiveMemberChange]
  );

  useEffect(() => {
    if (!autoPlay || interacting || members.length < 2) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      const currentIndex = members.findIndex((m) => m.id === resolvedActiveId);
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % members.length;
      selectMember(members[nextIndex]?.id ?? null);
    }, Math.max(rotationInterval, 1500));

    return () => window.clearInterval(timer);
  }, [autoPlay, interacting, members, resolvedActiveId, rotationInterval, selectMember]);

  return (
    <section className={cn("relative w-full py-8 text-foreground", className)} {...props}>
      <header className="mb-10 text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full text-xs font-medium border border-border/80 bg-secondary/60 text-muted-foreground">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C01E30]" />
          {eyebrow}
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      </header>

      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8 justify-items-center">
        {members.map((member) => {
          const statusText =
            member.tier === 'director'
              ? 'Directorate'
              : member.tier === 'advisor'
              ? 'Faculty Advisor'
              : 'Core Team';

          return (
            <li key={member.id} className="w-full max-w-[300px] flex justify-center">
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  selectMember(member.id);
                  onMemberClick?.(member);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectMember(member.id);
                    onMemberClick?.(member);
                  }
                }}
                className="group relative w-full overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#C01E30]/60 hover:shadow-xl hover:shadow-[#C01E30]/5 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Portrait Media Container */}
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-secondary/50 border border-border/50 mb-3.5">
                    {member.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={member.image}
                        alt={member.imageAlt ?? member.name}
                        loading="lazy"
                        draggable={false}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        style={{ objectPosition: member.imagePosition ?? 'center top' }}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 text-white">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#C01E30]/40 bg-[#C01E30]/15 text-lg font-bold text-[#C01E30]">
                          {initials(member.name)}
                        </span>
                      </div>
                    )}

                    {/* Badge Pill & Quick LinkedIn Link */}
                    <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wide shadow-xs',
                          member.tier === 'director'
                            ? 'bg-[#C01E30] text-white'
                            : 'bg-black/75 text-white/90 border border-white/10 backdrop-blur-md'
                        )}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                        {statusText}
                      </span>

                      {member.linkedinUrl && (
                        <a
                          href={member.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`${member.name} on LinkedIn`}
                          title="Open LinkedIn Profile"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A66C2] text-white shadow-sm hover:bg-[#004182] transition-colors"
                        >
                          <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                            <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                          </svg>
                        </a>
                      )}
                    </div>

                    {/* Gradient Scrim */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
                    />
                  </div>

                  {/* Header Details */}
                  <h3 className="font-bold text-foreground text-base tracking-tight transition-colors group-hover:text-[#C01E30] line-clamp-1">
                    {member.name}
                  </h3>

                  {(member.role || member.expertise) && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {member.role || member.expertise}
                    </p>
                  )}
                </div>

                {/* Card Action Hint — Direct Link to Full Stats Dossier + 3D Card */}
                <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    3D Card
                  </span>
                  <Link
                    href={`/members/${encodeURIComponent(member.id)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C01E30] hover:underline"
                  >
                    <span>Profile &amp; Stats</span>
                    <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default TeamRevealGrid;
