'use client';

import { useMemo, useState } from 'react';
import type {
  EventParticipationComparison,
  OrganizationTrendPoint,
} from '../../lib/analytics/serverAnalytics';

function EmptyChartNotice({ message }: { message: string }) {
  return (
    <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF]/60 dark:bg-black/20 px-4 text-center text-xs text-[#777570] dark:text-[#9E9A93]">
      {message}
    </div>
  );
}

type CompactMetricMode = 'attendance' | 'registrations' | 'events';

/**
 * Crextio-inspired slim vertical capsule bar chart with floating top dots,
 * EDC crimson highlight on the selected/peak bar, and a floating tooltip pill.
 */
export function CompactActivitySparkChart({
  points,
  mode = 'attendance',
}: {
  points: OrganizationTrendPoint[];
  mode?: CompactMetricMode;
}) {
  const slice = useMemo(() => points.slice(-7), [points]);

  const peakIndex = useMemo(() => {
    if (slice.length === 0) return -1;
    let bestIdx = slice.length - 1;
    let bestVal = -1;
    slice.forEach((pt, idx) => {
      const val =
        mode === 'attendance'
          ? pt.verifiedAttendance
          : mode === 'registrations'
            ? pt.registrations
            : pt.eventsScheduled;
      if (val >= bestVal) {
        bestVal = val;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [slice, mode]);

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const activeIdx = selectedIdx !== null && slice[selectedIdx] ? selectedIdx : peakIndex;

  if (slice.length === 0) {
    return (
      <EmptyChartNotice message="No monthly activity records in this academic-year window yet." />
    );
  }

  const getValue = (pt: OrganizationTrendPoint) =>
    mode === 'attendance'
      ? pt.verifiedAttendance
      : mode === 'registrations'
        ? pt.registrations
        : pt.eventsScheduled;

  const maxVal = Math.max(1, ...slice.map(getValue));

  return (
    <div className="pt-5">
      <div className="grid gap-2 items-end h-36" style={{ gridTemplateColumns: `repeat(${slice.length}, minmax(0, 1fr))` }}>
        {slice.map((pt, idx) => {
          const val = getValue(pt);
          const barPct = val > 0 ? Math.max(18, Math.round((val / maxVal) * 100)) : 8;
          const isSelected = idx === activeIdx;

          return (
            <button
              key={pt.periodKey}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              onMouseEnter={() => setSelectedIdx(idx)}
              className="group relative flex flex-col items-center justify-end h-full border-0 bg-transparent p-0 cursor-pointer focus-visible:outline-none"
            >
              {/* Floating Tooltip Pill above selected bar */}
              {isSelected && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#C51E2E] px-2 py-0.5 text-[10px] font-medium text-white shadow-[0_6px_14px_-4px_rgba(197,30,46,0.45)] tabular-nums transition-all duration-150 z-10">
                  {val}
                </div>
              )}

              {/* Dot + Slim Rounded Capsule Bar */}
              <div className="flex flex-col items-center justify-end h-28 w-full gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#C51E2E]'
                      : val > 0
                        ? 'bg-[#202020] dark:bg-[#F4F3EF]'
                        : 'bg-black/15 dark:bg-white/15'
                  }`}
                />
                <div
                  className={`w-[7px] rounded-full transition-all duration-200 ${
                    isSelected
                      ? 'bg-[#C51E2E]'
                      : val > 0
                        ? 'bg-[#242424] dark:bg-[#E7E3DC] group-hover:bg-[#C51E2E]/70'
                        : 'bg-black/10 dark:bg-white/10'
                  }`}
                  style={{ height: `${barPct}%` }}
                />
              </div>

              <span
                className={`mt-2 text-[11px] font-normal whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'text-[#202020] dark:text-[#F4F3EF] font-medium'
                    : 'text-[#777570] dark:text-[#9E9A93]'
                }`}
              >
                {pt.label}
              </span>
            </button>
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
        <span className="inline-flex items-center gap-1.5 text-[#777570] dark:text-[#9E9A93]">
          <span className="h-2 w-2 rounded-full bg-[#D8D3C8] dark:bg-[#49433C]" />
          Scheduled Events
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#C51E2E]">
          <span className="h-2 w-2 rounded-full bg-[#C51E2E]" />
          Confirmed Conducted
        </span>
      </div>

      <div className="flex items-end gap-3 overflow-x-auto pb-1 h-44 pt-4">
        {points.map((pt) => {
          const schedH = Math.max(6, Math.round((pt.eventsScheduled / maxEvents) * 100));
          const condH = Math.max(6, Math.round((pt.eventsConducted / maxEvents) * 100));
          return (
            <div key={pt.periodKey} className="flex flex-col items-center justify-end h-full min-w-[42px] flex-1">
              <div className="text-[10px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums mb-1.5">
                {pt.eventsConducted}/{pt.eventsScheduled}
              </div>
              <div className="flex items-end gap-1.5 h-28 w-full justify-center">
                <div
                  className="w-2 rounded-full bg-[#D8D3C8] dark:bg-[#49433C]"
                  style={{ height: `${pt.eventsScheduled > 0 ? schedH : 6}%` }}
                />
                <div
                  className="w-2 rounded-full bg-[#C51E2E]"
                  style={{ height: `${pt.eventsConducted > 0 ? condH : 6}%` }}
                />
              </div>
              <span className="mt-2 text-[10px] text-[#777570] dark:text-[#9E9A93] whitespace-nowrap">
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
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 min-w-[320px]">
        <defs>
          <linearGradient id="audienceGrowthGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C51E2E" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#C51E2E" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0.33, 0.66].map((t) => {
          const y = padY + innerH * (1 - t);
          return (
            <line
              key={t}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.06"
              strokeDasharray="3 4"
            />
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#audienceGrowthGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#C51E2E"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((c) => (
          <g key={c.point.periodKey}>
            <circle cx={c.x} cy={c.y} r="3.5" fill="#FCFBF8" stroke="#C51E2E" strokeWidth="2.25" />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              className="fill-[#202020] dark:fill-[#F4F3EF] text-[10px] font-medium"
            >
              {c.point.uniqueAudienceCumulative}
            </text>
            <text
              x={c.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-[#777570] dark:fill-[#9E9A93] text-[10px]"
            >
              {c.point.label}
            </text>
          </g>
        ))}
      </svg>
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
              <span className="font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                {ev.title}
              </span>
              <span className="shrink-0 text-[11px] text-[#777570] dark:text-[#9E9A93] tabular-nums">
                {ev.verifiedAttendance} / {ev.registrations} attended
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#242424] dark:bg-[#E7E3DC]"
                  style={{ width: `${ev.registrations > 0 ? Math.max(3, regW) : 0}%` }}
                />
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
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
            className="flex items-center gap-3 rounded-2xl bg-[#F4F3EF]/85 dark:bg-black/20 px-3.5 py-2.5 border border-black/[0.05] dark:border-white/[0.06]"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                {ev.title}
              </div>
              <div className="text-[11px] text-[#777570] dark:text-[#9E9A93] capitalize">
                {ev.outcome === 'conducted' ? 'Conducted' : ev.status.replace('_', ' ')} · {ev.verifiedAttendance} check-ins
              </div>
            </div>
            <div className="w-28 shrink-0">
              <div className="flex justify-end text-xs font-medium text-[#C51E2E] tabular-nums mb-1">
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
