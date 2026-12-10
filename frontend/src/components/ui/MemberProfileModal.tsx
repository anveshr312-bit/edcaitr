"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, Award, Mail, Check, ExternalLink, ArrowUpRight } from "lucide-react";
import { getImageKitUrl } from "../../lib/media/imagekit";
import ProfileCard from "./ProfileCard";
import { EDC_MONOGRAM_FOIL_DATA_URL } from "./EdcMark";

export interface ModalMemberProfile {
  id: string;
  name: string;
  role?: string;
  avatarUrl?: string | null;
  bio?: string | null;
  designation?: string | null;
  company?: string | null;
  linkedinUrl?: string | null;
  email?: string | null;
  tier?: "director" | "advisor" | "core_team";
}

interface Props {
  member: ModalMemberProfile | null;
  onClose: () => void;
}

export function MemberProfileModal({ member, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (member) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [member, onClose]);

  if (!member || typeof document === "undefined") return null;

  const photo = member.avatarUrl
    ? getImageKitUrl(member.avatarUrl) || member.avatarUrl
    : null;

  const roleLabel =
    member.tier === "advisor"
      ? "Advisor · Strategic Guidance"
      : "Core Team Member";

  const contactEmail = member.email || "edc@acropolis.in";
  const subject = encodeURIComponent(`Connecting with ${member.name} via EDC Acropolis`);
  const mailtoUrl = `mailto:${contactEmail}?subject=${subject}`;

  const handleConnectAction = () => {
    if (member.linkedinUrl) {
      window.open(member.linkedinUrl, "_blank", "noopener,noreferrer");
    } else {
      handleCopyEmail();
      window.location.href = mailtoUrl;
    }
  };

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(contactEmail);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // Fallback
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 pt-20 pb-8 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-md overflow-hidden rounded-3xl border border-border/60 bg-card p-5 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* 3D Holographic ProfileCard Centerpiece */}
        <div className="flex justify-center pt-2 pb-3">
          <ProfileCard
            name={member.name}
            title={member.designation || member.company || roleLabel}
            handle={
              member.name.toLowerCase().replace(/[^a-z0-9]/g, "") || "edcaitr"
            }
            status={roleLabel}
            statusColor="#C01E30"
            contactText={member.linkedinUrl ? "LinkedIn" : "Connect"}
            avatarUrl={photo || undefined}
            iconUrl={EDC_MONOGRAM_FOIL_DATA_URL}
            holo={0.85}
            glare={0.55}
            tiltStrength={14}
            parallax={10}
            radius={18}
            enableTilt={true}
            intro={true}
            showUserInfo={true}
            enableMobileTilt={false}
            theme="dark"
            onContactClick={handleConnectAction}
            className="w-full max-w-[320px]"
          />
        </div>

        {/* Bio */}
        {member.bio && (
          <div className="mt-3 pt-3 border-t border-border/40">
            <h4 className="text-xs font-semibold text-foreground/80 mb-1.5">
              About &amp; background
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {member.bio}
            </p>
          </div>
        )}

        {/* Copy Feedback Toast */}
        {copied && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
            <Check className="h-4 w-4" />
            <span>Copied contact address ({contactEmail}) to clipboard!</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/members/${encodeURIComponent(member.id)}`}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C01E30] hover:underline"
          >
            <Award className="h-3.5 w-3.5" />
            <span>Full Profile &amp; Stats</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <div className="flex items-center gap-2">
            {member.linkedinUrl ? (
              <a
                href={member.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0077B5] hover:bg-[#006097] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
                <span>LinkedIn</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleConnectAction}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C01E30] hover:bg-[#A01828] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Contact Desk</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border/60 bg-secondary/60 hover:bg-secondary text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Copy official email"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Mail className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Email"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default MemberProfileModal;
