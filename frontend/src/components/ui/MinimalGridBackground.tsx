'use client';

import React, { useEffect, useRef } from 'react';

export interface MinimalGridBackgroundProps {
  /** Grid pattern style: 'grid' (hairline lines) or 'dots' (minimal dot matrix) */
  variant?: 'grid' | 'dots';
  /** Grid cell size in px (default 48) */
  size?: number;
  /** Whether to show a subtle desktop cursor spotlight (default true) */
  interactive?: boolean;
  className?: string;
}

/**
 * MinimalGridBackground
 *
 * Zero-re-render, GPU-composited grid background. Updates CSS variables directly
 * on pointermove (desktop fine-pointer only) instead of running a continuous rAF loop.
 */
export function MinimalGridBackground({
  variant = 'grid',
  size = 48,
  interactive = true,
  className = '',
}: MinimalGridBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const el = spotlightRef.current;
    if (!el) return;

    let pending = false;
    let lastX = 0;
    let lastY = 0;

    const commit = () => {
      pending = false;
      el.style.setProperty('--mx', `${lastX}px`);
      el.style.setProperty('--my', `${lastY}px`);
      el.style.opacity = '1';
    };

    const handlePointerMove = (e: PointerEvent) => {
      lastX = Math.round(e.clientX);
      lastY = Math.round(e.clientY);
      if (!pending) {
        pending = true;
        requestAnimationFrame(commit);
      }
    };

    const handleMouseLeave = () => {
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [interactive]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
    >
      {/* 1. Delicate Top Ambient Brand Glow */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[520px] max-w-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 40% at 50% -5%, rgba(192, 30, 48, 0.045), transparent 75%)',
        }}
      />

      {/* 2. Subtle Base Hairline Pattern */}
      {variant === 'grid' ? (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, var(--border-hairline) 1px, transparent 1px),
              linear-gradient(to bottom, var(--border-hairline) 1px, transparent 1px)
            `,
            backgroundSize: `${size}px ${size}px`,
            maskImage:
              'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 80%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 80%)',
            opacity: 0.65,
          }}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle, var(--border-hairline) 1px, transparent 1px)',
            backgroundSize: `${size}px ${size}px`,
            maskImage:
              'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 80%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 80%)',
            opacity: 0.75,
          }}
        />
      )}

      {/* 3. Subtle Interactive Cursor Spotlight (Desktop Only, 0 React re-renders) */}
      {interactive && (
        <div
          ref={spotlightRef}
          className="absolute inset-0 transition-opacity duration-300 opacity-0"
          style={{
            background:
              'radial-gradient(420px circle at var(--mx, 50%) var(--my, 20%), rgba(192, 30, 48, 0.035), transparent 70%)',
          }}
        />
      )}
    </div>
  );
}

export default MinimalGridBackground;
