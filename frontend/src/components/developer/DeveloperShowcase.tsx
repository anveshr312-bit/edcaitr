'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Globe } from 'lucide-react';
import { EdcMark } from '../ui/EdcMark';

const DynamicLanyard = dynamic(() => import('./Lanyard'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-full w-full items-center justify-center"
      aria-label="Loading interactive 3D credential"
    >
      <div className="h-[340px] w-[240px] animate-pulse rounded-[18px] border border-white/10 bg-[#141010]/70 sm:h-[400px] sm:w-[280px]" />
    </div>
  ),
});

export interface DeveloperLinksConfig {
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
}

export const DEVELOPER_LINKS: Required<DeveloperLinksConfig> = {
  githubUrl: process.env.NEXT_PUBLIC_DEVELOPER_GITHUB || 'https://github.com/anveshr312-bit',
  linkedinUrl: process.env.NEXT_PUBLIC_DEVELOPER_LINKEDIN || '',
  portfolioUrl: process.env.NEXT_PUBLIC_DEVELOPER_PORTFOLIO || '',
};

const DESKTOP_LANYARD_ANCHOR = 0.58;
const MOBILE_LANYARD_ANCHOR = 0.5;

function GitHubMonoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function LinkedInMonoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

export default function DeveloperShowcase({
  githubUrl = DEVELOPER_LINKS.githubUrl,
  linkedinUrl = DEVELOPER_LINKS.linkedinUrl,
  portfolioUrl = DEVELOPER_LINKS.portfolioUrl,
}: DeveloperLinksConfig) {
  const prefersReducedMotion = useReducedMotion();
  const [isFlipped, setIsFlipped] = useState(false);
  const [flipTrigger, setFlipTrigger] = useState(0);
  const [isCompactMobile, setIsCompactMobile] = useState(false);
  const [configHint, setConfigHint] = useState<string | null>(null);
  const [lanyardReady, setLanyardReady] = useState(false);

  useEffect(() => {
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(() => setLanyardReady(true), { timeout: 300 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setLanyardReady(true), 120);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsCompactMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!configHint) return;
    const t = window.setTimeout(() => setConfigHint(null), 2600);
    return () => window.clearTimeout(t);
  }, [configHint]);

  const fadeProps = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  const pillClass =
    'inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-transparent px-2.5 py-1.5 text-[11px] sm:gap-1.5 sm:px-3.5 sm:text-xs font-medium text-[#E8E5DF] transition-colors duration-200 hover:border-[#C51E2E]/70 hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C51E2E]/60 no-underline cursor-pointer';

  const socialItems = [
    {
      id: 'github',
      label: 'GitHub',
      url: githubUrl,
      icon: <GitHubMonoIcon />,
      hint: null,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      url: linkedinUrl,
      icon: <LinkedInMonoIcon />,
      hint: 'LinkedIn URL can be configured via NEXT_PUBLIC_DEVELOPER_LINKEDIN.',
    },
    {
      id: 'portfolio',
      label: 'Portfolio',
      url: portfolioUrl,
      icon: <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />,
      hint: 'Portfolio URL can be configured via NEXT_PUBLIC_DEVELOPER_PORTFOLIO.',
    },
  ];

  return (
    <div
      className="relative isolate flex min-h-[100svh] w-full flex-col overflow-x-clip bg-[#0C0B0B] text-[#E8E5DF] lg:h-[100svh] lg:overflow-hidden"
      style={{ colorScheme: 'dark' }}
    >
      {/* 1. Ambient Studio Illumination, Fine Grain, Sweeping Arcs & Oversized Backdrop */}
      <motion.div
        aria-hidden="true"
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        {/* Subtle right-side crimson illumination & beneath-badge warm pool */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 86% 48%, rgba(197, 30, 46, 0.14) 0%, rgba(20, 16, 16, 0.4) 46%, transparent 74%), radial-gradient(ellipse 36% 18% at 54% 92%, rgba(197, 30, 46, 0.22) 0%, transparent 72%)',
          }}
        />

        {/* Thin sweeping architectural curves */}
        <svg
          className="absolute inset-0 h-full w-full opacity-70"
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-120 680 C 260 540, 540 840, 960 660 C 1220 550, 1380 420, 1580 340"
            stroke="rgba(197, 30, 46, 0.12)"
            strokeWidth="1.2"
          />
          <path
            d="M280 960 C 560 720, 920 790, 1480 620"
            stroke="rgba(255, 255, 255, 0.04)"
            strokeWidth="1"
          />
          <path
            d="M740 -80 C 940 160, 1220 260, 1540 120"
            stroke="rgba(255, 255, 255, 0.04)"
            strokeWidth="1"
          />
        </svg>

        {/* Extremely subtle film grain overlay */}
        <div
          className="absolute inset-0 opacity-[0.032]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          }}
        />

        {/* Oversized DEVELOPER watermark behind lanyard */}
        <div className="absolute inset-x-0 top-[46%] flex items-center justify-center lg:inset-y-0 lg:top-0 lg:right-[-2%] lg:left-[26%]">
          <span className="font-sans text-[21vw] lg:text-[clamp(8rem,15.5vw,16.5rem)] font-black uppercase leading-none tracking-[-0.045em] text-[#E8E5DF]/[0.038] select-none whitespace-nowrap">
            DEVELOPER
          </span>
        </div>
      </motion.div>

      {/* Interactive 3D Hanging Lanyard Stage (Full Viewport — zero edge clipping) */}
      <div className="pointer-events-auto absolute inset-0 z-20">
        {lanyardReady ? (
          <DynamicLanyard
            frontImage="/developer/front.png"
            backImage="/developer/back.png"
            strapImage="/developer/strap.png?v=3"
            strapColor="#111113"
            cardColor="#141010"
            orientation="portrait"
            finish="glossy"
            metal="silver"
            cornerRadius={0.55}
            strapWidth={isCompactMobile ? 0.65 : 0.78}
            size={isCompactMobile ? 0.39 : 0.54}
            anchor={isCompactMobile ? MOBILE_LANYARD_ANCHOR : DESKTOP_LANYARD_ANCHOR}
            strapLength={isCompactMobile ? 0.76 : 0.46}
            breeze={0.35}
            interactive={true}
            intro={false}
            damping={0.55}
            elasticity={0.5}
            gravity={1}
            flipTrigger={flipTrigger}
            onFlipChange={setIsFlipped}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            aria-label="Loading interactive 3D credential"
          >
            <div className="h-[340px] w-[240px] rounded-[18px] border border-white/10 bg-[#141010]/70 sm:h-[400px] sm:w-[280px]" />
          </div>
        )}
      </div>

      {/* 2. Minimal Transparent 3-Part Header */}
      <motion.header
        {...(prefersReducedMotion
          ? {}
          : {
              initial: { opacity: 0, y: -8 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.45, delay: 0.12, ease: [0.22, 1, 0.36, 1] },
            })}
        className="pointer-events-none relative z-40 mx-auto flex h-14 w-full max-w-[1440px] shrink-0 items-center justify-between bg-gradient-to-b from-[#0C0B0B] via-[#0C0B0B]/85 to-transparent px-5 sm:h-16 sm:px-10 lg:bg-none lg:px-14"
      >
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 text-xs font-medium text-[#E8E5DF]/80 transition-colors hover:text-[#E8E5DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C51E2E]/60 rounded-full py-1 px-1 no-underline sm:text-[13px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Back to EDC</span>
        </Link>

        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[#E8E5DF] no-underline sm:text-[15px]"
          aria-label="EDC Acropolis Home"
        >
          <EdcMark className="h-4.5 w-auto sm:h-5" color="#C51E2E" ariaHidden />
          <span>EDC Acropolis</span>
        </Link>

        <span className="hidden text-[11px] font-medium uppercase tracking-[0.22em] text-[#A5A19F] md:block">
          BEHIND THE WEBSITE
        </span>
        {/* Spacer to preserve true centering on small screens when right label is hidden */}
        <span className="w-[72px] md:hidden" aria-hidden="true" />
      </motion.header>

      {/* 3. Asymmetric 3-Zone Desktop Stage / Recomposed Mobile Layout */}
      <main className="pointer-events-none relative mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] items-center px-5 pb-5 pt-1 sm:px-10 lg:grid-cols-12 lg:gap-4 lg:px-14 lg:pb-0 lg:pt-0">
        {/* Zone 1 (Left ~38%): Headline, Divider, Credit & Social Links */}
        <div className="order-1 flex min-w-0 flex-col items-start justify-center lg:col-span-5 lg:pr-6">
          <div className="relative z-10 pointer-events-none">
            <motion.h1
              {...fadeProps(0.2)}
              className="font-sans m-0 flex flex-col text-[#E8E5DF] select-none"
            >
              <span className="text-[clamp(2.05rem,7.2vw,6.1rem)] font-light leading-[0.98] tracking-[-0.035em] text-[#E8E5DF]">
                Behind the
              </span>
              <span className="text-[clamp(2.45rem,8.4vw,7rem)] font-extrabold leading-[0.9] tracking-[-0.04em] text-[#E8E5DF]">
                pixels.
              </span>
            </motion.h1>

            <motion.div
              {...fadeProps(0.28)}
              aria-hidden="true"
              className="mt-3.5 h-[2.5px] w-14 rounded-full bg-gradient-to-r from-[#C51E2E] via-[#C51E2E] to-transparent sm:mt-6 sm:w-20"
            />

            <motion.div {...fadeProps(0.35)} className="mt-3.5 space-y-0.5 text-[13px] sm:mt-6 sm:text-[17px]">
              <p className="m-0 max-w-[165px] font-normal leading-snug text-[#A5A19F] sm:max-w-none">
                Designed and developed by
              </p>
              <p className="m-0 font-semibold leading-snug text-[#E8E5DF]">
                Anvesh Rathore.
              </p>
            </motion.div>
          </div>

          {/* Desktop Social Links Row (Hidden on mobile where pills sit cleanly below lanyard) */}
          <motion.div
            {...fadeProps(0.42)}
            className="pointer-events-auto relative z-30 mt-6 hidden flex-wrap items-center gap-2.5 lg:flex"
          >
            {socialItems.map((item) =>
              item.url ? (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={pillClass}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </a>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  title={item.hint || undefined}
                  onClick={() => {
                    setFlipTrigger((c) => c + 1);
                    setConfigHint(item.hint);
                  }}
                  className={pillClass}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
              )
            )}
          </motion.div>

          {configHint && (
            <p className="relative z-30 mt-2.5 hidden text-[11px] text-[#A5A19F] lg:block" role="status">
              {configHint}
            </p>
          )}
        </div>

        {/* Zone 2 (Centre-Right ~40%): Flow Spacer & Status Dots (Lanyard renders edge-to-edge above) */}
        <div className="relative z-10 order-2 flex h-[370px] min-w-0 w-full flex-col items-center justify-end sm:h-[420px] lg:col-span-5 lg:h-[calc(100svh+10px)]">
          {/* Mobile inline subtle hint near badge */}
          <p className="pointer-events-none mb-2 text-[11px] italic tracking-wide text-[#A5A19F]/85 lg:hidden">
            Drag, swing or tap to flip the card.
          </p>
        </div>

        {/* Subtle bottom face indicator dots */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-10 order-3 mb-2 flex items-center justify-center gap-2 lg:absolute lg:bottom-8 lg:left-[58%] lg:mb-0 lg:-translate-x-1/2"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              !isFlipped ? 'bg-[#C51E2E]' : 'bg-white/25'
            }`}
          />
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              isFlipped ? 'bg-[#C51E2E]' : 'bg-white/25'
            }`}
          />
          <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
        </div>

        {/* Zone 3 (Far-Right ~22%): Handwritten Interaction Annotation */}
        <motion.div
          {...(prefersReducedMotion
            ? {}
            : {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                transition: { duration: 0.6, delay: 0.72, ease: 'easeOut' },
              })}
          aria-hidden="true"
          className="pointer-events-none relative z-10 order-3 hidden select-none flex-col items-start justify-center lg:col-span-2 lg:flex lg:-translate-x-5 lg:-translate-y-6"
        >
          <p
            className="m-0 -rotate-6 text-[17px] leading-snug tracking-wide text-[#E8E5DF]/85"
            style={{ fontFamily: "'Segoe Print', 'Bradley Hand', 'Caveat', cursive" }}
          >
            Drag, swing or
            <br />
            tap to flip the card.
          </p>
          <svg
            className="mt-3 -ml-10 h-11 w-20 text-[#E8E5DF]/70"
            viewBox="0 0 96 52"
            fill="none"
          >
            <path
              d="M84 8 C 68 34, 38 42, 12 34"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M20 26 L 10 34 L 22 41"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        {/* Mobile Bottom Compact Row of Social Pills */}
        <motion.div
          {...fadeProps(0.42)}
          className="pointer-events-auto relative z-30 order-4 flex min-w-0 w-full flex-wrap items-center justify-center gap-2 pt-1 lg:hidden"
        >
          {socialItems.map((item) =>
            item.url ? (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={pillClass}
              >
                {item.icon}
                <span>{item.label}</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </a>
            ) : (
              <button
                key={item.id}
                type="button"
                title={item.hint || undefined}
                onClick={() => {
                  setFlipTrigger((c) => c + 1);
                  setConfigHint(item.hint);
                }}
                className={pillClass}
              >
                {item.icon}
                <span>{item.label}</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </button>
            )
          )}
        </motion.div>
      </main>
    </div>
  );
}
