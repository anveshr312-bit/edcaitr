'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { animate } from 'motion/react';
import { cn } from '../../lib/utils';

export interface SpotlightNavItem {
  label: string;
  href: string;
  exact?: boolean;
}

export interface SpotlightNavbarProps {
  items: readonly SpotlightNavItem[];
  className?: string;
  navClassName?: string;
  onItemClick?: (item: SpotlightNavItem, index: number) => void;
}

export function SpotlightNavbar({
  items,
  className,
  navClassName,
  onItemClick,
}: SpotlightNavbarProps) {
  const pathname = usePathname() || '/workspace';
  const router = useRouter();
  const navRef = useRef<HTMLDivElement>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const activeIndex = useMemo(() => {
    const idx = items.findIndex((item) =>
      item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    );
    return idx >= 0 ? idx : 0;
  }, [items, pathname]);

  const spotlightX = useRef(0);
  const ambienceX = useRef(0);

  // Prefetch all nav routes upfront for instant route transitions
  useEffect(() => {
    items.forEach((item) => {
      router.prefetch(item.href);
    });
  }, [items, router]);

  // Pointer spotlight tracking
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = nav.getBoundingClientRect();
      const x = e.clientX - rect.left;
      setHoverX(x);
      spotlightX.current = x;
      nav.style.setProperty('--spotlight-x', `${x}px`);
    };

    const handleMouseLeave = () => {
      setHoverX(null);
      const activeItem = nav.querySelector(`[data-index="${activeIndex}"]`);
      if (activeItem) {
        const navRect = nav.getBoundingClientRect();
        const itemRect = activeItem.getBoundingClientRect();
        const targetX = itemRect.left - navRect.left + itemRect.width / 2;

        animate(spotlightX.current, targetX, {
          type: 'spring',
          stiffness: 280,
          damping: 26,
          onUpdate: (v) => {
            spotlightX.current = v;
            nav.style.setProperty('--spotlight-x', `${v}px`);
          },
        });
      }
    };

    nav.addEventListener('mousemove', handleMouseMove);
    nav.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      nav.removeEventListener('mousemove', handleMouseMove);
      nav.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [activeIndex]);

  // Active item ambience spring animation
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeItem = nav.querySelector(`[data-index="${activeIndex}"]`);
    if (activeItem) {
      const navRect = nav.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();
      const targetX = itemRect.left - navRect.left + itemRect.width / 2;

      animate(ambienceX.current, targetX, {
        type: 'spring',
        stiffness: 320,
        damping: 28,
        onUpdate: (v) => {
          ambienceX.current = v;
          nav.style.setProperty('--ambience-x', `${v}px`);
        },
      });
    }
  }, [activeIndex]);

  return (
    <div className={cn('relative flex justify-center', className)}>
      <nav
        ref={navRef}
        aria-label="Workspace navigation"
        className={cn(
          'relative h-11 rounded-full overflow-hidden border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8]/92 dark:bg-[#242321]/92 backdrop-blur-md shadow-[0_6px_22px_-8px_rgba(32,32,32,0.12)] transition-colors duration-200',
          '[--spotlight-color:rgba(197,30,46,0.12)] dark:[--spotlight-color:rgba(255,255,255,0.14)]',
          '[--ambience-color:#C51E2E] dark:[--ambience-color:#FCFBF8]',
          navClassName
        )}
      >
        <ul className="relative flex items-center h-full px-1.5 gap-0.5 z-10 m-0 list-none">
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li key={item.href} className="relative h-full flex items-center justify-center m-0">
                <Link
                  href={item.href}
                  prefetch
                  data-index={idx}
                  onMouseEnter={() => router.prefetch(item.href)}
                  onClick={() => onItemClick?.(item, idx)}
                  className={cn(
                    'px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 rounded-full no-underline whitespace-nowrap',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C51E2E]/40',
                    isActive
                      ? 'text-[#202020] dark:text-[#FCFBF8] font-semibold'
                      : 'text-[#66645F] dark:text-[#A4A099] hover:text-[#202020] dark:hover:text-[#FCFBF8]'
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Moving cursor spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-200"
          style={{
            opacity: hoverX !== null ? 1 : 0,
            background:
              'radial-gradient(110px circle at var(--spotlight-x, 50%) 100%, var(--spotlight-color) 0%, transparent 60%)',
          }}
        />

        {/* Active ambience line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-[2.5px] z-[2]"
          style={{
            background:
              'radial-gradient(56px circle at var(--ambience-x, 50%) 0%, var(--ambience-color) 0%, transparent 100%)',
          }}
        />
      </nav>
    </div>
  );
}
