'use client';

import React, { useState } from 'react';
import Image from 'next/image';

type MediaCategory = 'all' | 'esummit' | 'kriyeta' | 'pitchbiz' | 'keynote' | 'video';

interface MediaItem {
  id: string;
  type: 'image' | 'video';
  title: string;
  edition: string;
  year: string;
  category: 'esummit' | 'kriyeta' | 'pitchbiz' | 'keynote';
  thumbnailUrl: string;
  mediaUrl: string;
  youtubeId?: string;
  caption: string;
  badge?: string;
}

const SUMMIT_MEDIA_ITEMS: MediaItem[] = [
  {
    id: 'esummit-24-grand-keynote',
    type: 'image',
    title: 'Flagship Inauguration & Conclave Concourse',
    edition: 'E-Summit 2024',
    year: '2024',
    category: 'esummit',
    thumbnailUrl: '/assets/images/hero_campus_founders_1795635040022.jpg',
    mediaUrl: '/assets/images/hero_campus_founders_1795635040022.jpg',
    caption: 'Over 1,200 delegates and student innovators gathered for the grand opening ceremony of Central India’s premier entrepreneurship summit.',
    badge: 'Flagship Inaugural',
  },
  {
    id: 'kriyeta-hack-sprint',
    type: 'image',
    title: 'Kriyeta 3.0: 36-Hour Autonomous Build Sprint',
    edition: 'Kriyeta 3.0',
    year: '2024',
    category: 'kriyeta',
    thumbnailUrl: '/assets/images/kriyeta_hackathon_sprint_1795635036313.jpg',
    mediaUrl: '/assets/images/kriyeta_hackathon_sprint_1795635036313.jpg',
    caption: 'Student engineering teams building production prototypes under time pressure with mentorship from industry leaders.',
    badge: '36H Hackathon',
  },
  {
    id: 'pitchbiz-jury-session',
    type: 'image',
    title: 'PitchBiz Angel & Seed Pitching Arena',
    edition: 'PitchBiz 2024',
    year: '2024',
    category: 'pitchbiz',
    thumbnailUrl: '/assets/images/pitchbiz_investor_arena_1795641224219.jpg',
    mediaUrl: '/assets/images/pitchbiz_investor_arena_1795641224219.jpg',
    caption: 'Shortlisted student startups pitching to institutional angel syndicates and venture scouts for seed grant commitments.',
    badge: 'Seed Arena',
  },
  {
    id: 'founder-masterclass-workshop',
    type: 'image',
    title: 'Executive Masterclass: Zero to Product-Market Fit',
    edition: 'E-Summit Masterclasses',
    year: '2024',
    category: 'keynote',
    thumbnailUrl: '/assets/images/founder_masterclass_workshop_1795641224665.jpg',
    mediaUrl: '/assets/images/founder_masterclass_workshop_1795641224665.jpg',
    caption: 'Interactive workshop on unit economics, legal incorporation for student founders, and early distribution funnels.',
    badge: 'Founder Clinic',
  },
  {
    id: 'esummit-recap-video',
    type: 'video',
    title: 'E-Summit 2024 Official Aftermovie & Milestone Recap',
    edition: 'Official Highlights',
    year: '2024',
    category: 'esummit',
    thumbnailUrl: '/assets/images/hero_campus_founders_1795635040022.jpg',
    mediaUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ', // Standard embed format with fallbacks
    youtubeId: 'dQw4w9WgXcQ',
    caption: 'A 3-minute cinematic recap of high-octane keynotes, product showcases, winner ceremonies, and panel sessions.',
    badge: 'Official Recap • 3m',
  },
  {
    id: 'kriyeta-prototyping-lab',
    type: 'image',
    title: 'Maker Lab & Hardware Architecture Showcase',
    edition: 'Kriyeta 2.0',
    year: '2023',
    category: 'kriyeta',
    thumbnailUrl: '/assets/images/csi_prototyping_fablab_1795635026195.jpg',
    mediaUrl: '/assets/images/csi_prototyping_fablab_1795635026195.jpg',
    caption: 'Makers fabricating IoT prototypes and smart hardware demos during the regional collegiate engineering conclave.',
    badge: 'Prototyping Lab',
  },
  {
    id: 'esummit-23-audience',
    type: 'image',
    title: 'Auditorium Keynote: Venture Capital in Tier-2 Ecosystems',
    edition: 'E-Summit 2023',
    year: '2023',
    category: 'keynote',
    thumbnailUrl: '/assets/images/summit_auditorium_stage_1795635026724.jpg',
    mediaUrl: '/assets/images/summit_auditorium_stage_1795635026724.jpg',
    caption: 'Fireside panel on regional tech clusters, angel syndicates in Madhya Pradesh, and tier-2 founder acceleration.',
    badge: 'Panel Conclave',
  },
  {
    id: 'pitchbiz-awards-ceremony',
    type: 'image',
    title: 'Valedictory & Seed Grant Felicitation',
    edition: 'PitchBiz 2023',
    year: '2023',
    category: 'pitchbiz',
    thumbnailUrl: '/assets/images/tedx_fireside_dialogue_1795641224444.jpg',
    mediaUrl: '/assets/images/tedx_fireside_dialogue_1795641224444.jpg',
    caption: 'Institutional leadership and venture judges awarding equity-free incubation grants to top student ventures.',
    badge: 'Grant Winners',
  },
];

export default function SummitMediaGallery() {
  const [activeTab, setActiveTab] = useState<MediaCategory>('all');
  const [activeModalItem, setActiveModalItem] = useState<MediaItem | null>(null);

  const filteredItems = SUMMIT_MEDIA_ITEMS.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'video') return item.type === 'video';
    return item.category === activeTab;
  });

  return (
    <section className="space-y-6 pt-6 border-t border-border/40">
      {/* Header and Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#C01E30]/20 bg-[#C01E30]/10 text-[#C01E30]">
            <span>Visual Archive &amp; Memories</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            Summit Highlights &amp; Media Gallery
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Explore live photo captures, workshop moments, and video recaps across past editions.
          </p>
        </div>

        {/* Filter Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar">
          {(
            [
              { key: 'all', label: 'All Media' },
              { key: 'esummit', label: 'E-Summit' },
              { key: 'kriyeta', label: 'Kriyeta' },
              { key: 'pitchbiz', label: 'PitchBiz' },
              { key: 'keynote', label: 'Keynotes' },
              { key: 'video', label: '🎬 Recaps' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#C01E30] text-white shadow-xs'
                    : 'bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Media Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            onClick={() => setActiveModalItem(item)}
            className="group relative rounded-2xl border border-border/60 bg-card overflow-hidden cursor-pointer hover:border-[#C01E30]/60 hover:shadow-md transition-all flex flex-col justify-between"
          >
            {/* Image Preview Container */}
            <div className="relative aspect-[16/10] w-full bg-secondary/50 overflow-hidden">
              <Image
                src={item.thumbnailUrl}
                alt={item.title}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              {/* Badge Overlay */}
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-black/60 backdrop-blur-md text-white border border-white/20">
                  {item.badge ?? item.edition}
                </span>
                {item.type === 'video' && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#C01E30] text-white flex items-center gap-1">
                    ▶ Play
                  </span>
                )}
              </div>

              {/* Year Chip */}
              <span className="absolute bottom-2.5 right-2.5 text-[10px] font-mono text-white/80 bg-black/50 px-2 py-0.5 rounded">
                {item.year}
              </span>
            </div>

            {/* Description & Action */}
            <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-mono text-[#C01E30] font-semibold">{item.edition}</p>
                <h3 className="text-xs sm:text-sm font-bold text-foreground line-clamp-2 leading-snug group-hover:text-[#C01E30] transition-colors">
                  {item.title}
                </h3>
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-2 pt-1">
                {item.caption}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox / Video Modal */}
      {activeModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in"
          onClick={() => setActiveModalItem(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-card border border-border rounded-2xl overflow-hidden shadow-2xl space-y-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-border flex items-center justify-between bg-secondary/30">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C01E30]/20 text-[#C01E30]">
                    {activeModalItem.edition}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">{activeModalItem.year}</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-foreground">
                  {activeModalItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalItem(null)}
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Media Content */}
            <div className="relative aspect-[16/9] w-full bg-black flex items-center justify-center">
              {activeModalItem.type === 'video' ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#C01E30] flex items-center justify-center shadow-lg shadow-red-900/40">
                    <span className="text-2xl font-bold ml-1">▶</span>
                  </div>
                  <div className="max-w-md space-y-1">
                    <h4 className="font-bold text-lg">{activeModalItem.title}</h4>
                    <p className="text-xs text-white/70">
                      Watch the complete high-definition recap &amp; highlight reels on the official EDC YouTube channel.
                    </p>
                  </div>
                  <a
                    href="https://www.youtube.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white text-black hover:bg-neutral-200 transition-colors"
                  >
                    Open on YouTube ↗
                  </a>
                </div>
              ) : (
                <Image
                  src={activeModalItem.mediaUrl}
                  alt={activeModalItem.title}
                  fill
                  className="object-contain"
                  sizes="100vw"
                  priority
                />
              )}
            </div>

            {/* Modal Caption Footer */}
            <div className="p-4 bg-card border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                {activeModalItem.caption}
              </p>
              <div className="flex items-center gap-2">
                <a
                  href={activeModalItem.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-secondary transition-colors"
                >
                  Full Resolution ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
