'use client';

import { useState } from 'react';
import type {
  EventParticipationComparison,
  OrganizationTrendPoint,
} from '../../lib/analytics/serverAnalytics';

function EmptyChartNotice({ message }: { message: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.1] bg-[#FAF7F2]/60 dark:bg-black/20 px-4 text-center text-xs text-[#787067] dark:text-[#9D948B]">
      {message}
    </div>
  );
}

/**
 * Compact dual-metric overview chart rendered on the Workspace Hub.
 */
export function CompactActivitySparkChart({
  points,
}: {
  points: OrganizationTrendPoint[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const slice = points.slice(-8);

  if (slice.length === 0) {
    return (
      <EmptyChartNotice message="No monthly activity records in this academic-year window yet." />
    );
  }

  const maxVal = Math.max(
    1,
    ...slice.map((p) => Math.max(p.registrations, p.verifiedAttendance))
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#787067] dark:text-[#9D948B]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#FAF7F2]">
            <span className="h-2 w-2 rounded-full bg-[#1C1917] dark:bg-[#E7E0D6]" />
            Registrations
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#C51E2E]">
            <span className="h-2 w-2 rounded-full bg-[#C51E2E]" />
            Verified Attendance
          </span>
        </div>
        {hoverIdx !== null && slice[hoverIdx] && (
          <span className="font-semibold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums">
            {slice[hoverIdx].label}: {slice[hoverIdx].registrations} reg · {slice[hoverIdx].verifiedAttendance} checked in
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 items-end h-40 pt-2">
        {slice.map((pt, idx) => {
          const regH = Math.max(6, Math.round((pt.registrations / maxVal) * 100));
          const attH = Math.max(4, Math.round((pt.verifiedAttendance / maxVal) * 100));
          const isHover = hoverIdx === idx;
          return (
            <div
              key={pt.periodKey}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className={`flex flex-col items-center justify-end h-full rounded-xl px-1 py-1.5 transition-colors ${
                isHover ? 'bg-black/[0.04] dark:bg-white/[0.06]' : ''
              }`}
            >
              <div className="flex items-end gap-1 h-28 w-full justify-center">
                <div
                  title={`${pt.label} Registrations: ${pt.registrations}`}
                  className="w-2.5 rounded-t-md bg-[#1C1917]/75 dark:bg-[#E7E0D6]/70 transition-all"
                  style={{ height: `${pt.registrations > 0 ? regH : 3}%` }}
                />
                <div
                  title={`${pt.label} Verified Attendance: ${pt.verifiedAttendance}`}
                  className="w-2.5 rounded-t-md bg-[#C51E2E] transition-all"
                  style={{ height: `${pt.verifiedAttendance > 0 ? attH : 3}%` }}
                />
              </div>
              <span className="mt-1.5 text-[10px] font-medium text-[#787067] dark:text-[#9D948B] truncate max-w-full">
                {pt.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chart 1: Event Activity Over Time (Scheduled vs Conducted).
 */
export function EventActivityTrendChart({
  points,
}: {
  points: OrganizationTrendPoint[];
}) {
  if (points.length === 0) {
    return <EmptyChartNotice message="No event activity recorded for this filter." />;
  }

  const maxEvents = Math.max(
    1,
    ...points.map((p) => Math.max(p.eventsScheduled, p.eventsConducted))
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#5C544B] dark:text-[#B5ACA3]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#D8CFC2] dark:bg-[#49433C]" />
          Scheduled Events
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-[#C51E2E]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#C51E2E]" />
          Confirmed Conducted
        </span>
      </div>

      <div className="flex items-end gap-2.5 overflow-x-auto pb-1 h-48 pt-4">
        {points.map((pt) => {
          const schedH = Math.max(4, Math.round((pt.eventsScheduled / maxEvents) * 100));
          const condH = Math.max(4, Math.round((pt.eventsConducted / maxEvents) * 100));
          return (
            <div key={pt.periodKey} className="flex flex-col items-center justify-end h-full min-w-[44px] flex-1">
              <div className="text-[10px] font-semibold text-[#1C1917] dark:text-[#FAF7F2] tabular-nums mb-1">
                {pt.eventsConducted}/{pt.eventsScheduled}
              </div>
              <div className="flex items-end gap-1 h-32 w-full justify-center">
                <div
                  className="w-3.5 rounded-t-md bg-[#D8CFC2] dark:bg-[#49433C]"
                  style={{ height: `${pt.eventsScheduled > 0 ? schedH : 3}%` }}
                />
                <div
                  className="w-3.5 rounded-t-md bg-[#C51E2E]"
                  style={{ height: `${pt.eventsConducted > 0 ? condH : 3}%` }}
                />
              </div>
              <span className="mt-1.5 text-[10px] font-medium text-[#787067] dark:text-[#9D948B] whitespace-nowrap">
                {pt.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chart 2: Audience Growth Over Time (Cumulative Unique Verified Participants).
 */
export function AudienceGrowthChart({
  points,
}: {
  points: OrganizationTrendPoint[];
}) {
  if (points.length === 0) {
    return <EmptyChartNotice message="No verified audience growth records in this window." />;
  }

  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxCum = Math.max(1, ...points.map((p) => p.uniqueAudienceCumulative));
  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padX + innerW / 2
        : padX + (idx / (points.length - 1)) * innerW;
    const y = padY + innerH - (p.uniqueAudienceCumulative / maxCum) * innerH;
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 min-w-[320px]">
          <defs>
            <linearGradient id="audienceGrowthGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C51E2E" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#C51E2E" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((t) => {
            const y = padY + innerH * (1 - t);
            return (
              <line
                key={t}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeDasharray="3 3"
              />
            );
          })}
          {areaPath && <path d={areaPath} fill="url(#audienceGrowthGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#C51E2E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {coords.map((c) => (
            <g key={c.point.periodKey}>
              <circle cx={c.x} cy={c.y} r="4" fill="#FAF7F2" stroke="#C51E2E" strokeWidth="2.5" />
              <text
                x={c.x}
                y={c.y - 9}
                textAnchor="middle"
                className="fill-[#1C1917] dark:fill-[#FAF7F2] text-[10px] font-semibold"
              >
                {c.point.uniqueAudienceCumulative}
              </text>
              <text
                x={c.x}
                y={height - 4}
                textAnchor="middle"
                className="fill-[#787067] dark:fill-[#9D948B] text-[10px]"
              >
                {c.point.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/**
 * Chart 3: Registrations vs Verified Attendance per Event.
 */
export function RegistrationsVsAttendanceChart({
  comparisons,
}: {
  comparisons: EventParticipationComparison[];
}) {
  if (comparisons.length === 0) {
    return <EmptyChartNotice message="No published events to compare registrations vs. attendance yet." />;
  }

  const maxCount = Math.max(
    1,
    ...comparisons.map((c) => Math.max(c.registrations, c.verifiedAttendance))
  );

  return (
    <div className="space-y-3">
      {comparisons.map((ev) => {
        const regW = Math.round((ev.registrations / maxCount) * 100);
        const attW = Math.round((ev.verifiedAttendance / maxCount) * 100);
        return (
          <div key={ev.eventId} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                {ev.title}
              </span>
              <span className="shrink-0 text-[11px] font-medium text-[#787067] dark:text-[#9D948B] tabular-nums">
                {ev.verifiedAttendance} / {ev.registrations} attended
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-black/[0.05] dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1C1917]/75 dark:bg-[#E7E0D6]/75"
                  style={{ width: `${ev.registrations > 0 ? Math.max(3, regW) : 0}%` }}
                />
              </div>
              <div className="h-2 w-full rounded-full bg-black/[0.05] dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C51E2E]"
                  style={{ width: `${ev.verifiedAttendance > 0 ? Math.max(3, attW) : 0}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Chart 4: Event Participation Trends (Attendance Conversion Rate %).
 */
export function ParticipationTrendChart({
  comparisons,
}: {
  comparisons: EventParticipationComparison[];
}) {
  const valid = comparisons.filter((c) => c.registrations > 0);
  if (valid.length === 0) {
    return <EmptyChartNotice message="Participation rate trends appear once events have registrations." />;
  }

  return (
    <div className="space-y-2.5">
      {valid.map((ev) => {
        const pct = ev.attendanceRatePct ?? 0;
        return (
          <div
            key={ev.eventId}
            className="flex items-center gap-3 rounded-xl bg-[#FAF7F2]/80 dark:bg-black/20 px-3 py-2.5 border border-black/[0.05] dark:border-white/[0.06]"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF7F2] truncate">
                {ev.title}
              </div>
              <div className="text-[11px] text-[#787067] dark:text-[#9D948B] capitalize">
                {ev.outcome === 'conducted' ? 'Conducted' : ev.status.replace('_', ' ')} · {ev.verifiedAttendance} check-ins
              </div>
            </div>
            <div className="w-28 shrink-0">
              <div className="flex justify-end text-xs font-bold text-[#C51E2E] tabular-nums mb-1">
                {pct}%
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                <div className="h-full rounded-full bg-[#C51E2E]" style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
