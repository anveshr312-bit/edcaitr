'use client';

import { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import { formatEventDateTimeIST, fromDatetimeLocalIST } from '../../lib/events/datetime';

const TIME_PRESETS = [
  { label: '9:30 AM', value: '09:30' },
  { label: '10:00 AM', value: '10:00' },
  { label: '11:00 AM', value: '11:00' },
  { label: '1:00 PM', value: '13:00' },
  { label: '2:00 PM', value: '14:00' },
  { label: '4:00 PM', value: '16:00' },
];

function splitDateTimeLocal(val: string): { date: string; time: string } {
  if (!val) return { date: '', time: '' };
  const [date, timePart] = val.split('T');
  return {
    date: date ?? '',
    time: timePart ? timePart.slice(0, 5) : '',
  };
}

export default function EventDateTimeField({
  startsAt,
  endsAt,
  onChange,
}: {
  startsAt: string;
  endsAt: string;
  onChange: (next: { startsAt: string; endsAt: string }) => void;
}) {
  const startParts = splitDateTimeLocal(startsAt);
  const endParts = splitDateTimeLocal(endsAt);

  const [isMultiDay, setIsMultiDay] = useState<boolean>(() =>
    Boolean(startParts.date && endParts.date && endParts.date !== startParts.date)
  );

  useEffect(() => {
    if (startParts.date && endParts.date && endParts.date !== startParts.date) {
      setIsMultiDay(true);
    }
  }, [startParts.date, endParts.date]);

  const startDate = startParts.date;
  const startTime = startParts.time;
  const endDate = isMultiDay ? endParts.date || startDate : startDate;
  const endTime = endParts.time;

  function emit(nextStartDate: string, nextStartTime: string, nextEndDate: string, nextEndTime: string) {
    const cleanStartTime = nextStartTime || '10:00';
    const nextStartsAt = nextStartDate ? `${nextStartDate}T${cleanStartTime}` : '';
    const effectiveEndDate = isMultiDay ? nextEndDate || nextStartDate : nextStartDate;
    const nextEndsAt =
      effectiveEndDate && nextEndTime ? `${effectiveEndDate}T${nextEndTime}` : '';
    onChange({ startsAt: nextStartsAt, endsAt: nextEndsAt });
  }

  const previewStartIso = startsAt ? fromDatetimeLocalIST(startsAt) : null;
  const previewEndIso = endsAt ? fromDatetimeLocalIST(endsAt) : null;

  return (
    <div className="sm:col-span-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-2-mood)]">
          <Calendar className="h-4 w-4 text-[#C01E30]" />
          <span>Date &amp; Time (IST)</span>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isMultiDay}
            onChange={(e) => {
              const checked = e.target.checked;
              setIsMultiDay(checked);
              if (!checked && startDate && endTime) {
                onChange({
                  startsAt,
                  endsAt: `${startDate}T${endTime}`,
                });
              } else if (!checked) {
                onChange({ startsAt, endsAt: '' });
              }
            }}
            className="h-3.5 w-3.5 rounded accent-[#C01E30]"
          />
          <span>Multi-day event</span>
        </label>
      </div>

      <div className={`grid gap-3 ${isMultiDay ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <div>
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
            {isMultiDay ? 'Start Date' : 'Event Date'}
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => emit(e.target.value, startTime, isMultiDay ? endDate : e.target.value, endTime)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
            Start Time
          </label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => emit(startDate, e.target.value, endDate, endTime)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
          />
        </div>

        {isMultiDay && (
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              End Date
            </label>
            <input
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => emit(startDate, startTime, e.target.value, endTime)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
            End Time <span className="font-normal text-[var(--text-muted)]">(optional)</span>
          </label>
          <input
            type="time"
            value={endTime}
            onChange={(e) => emit(startDate, startTime, endDate, e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] mr-1">
          <Clock className="h-3 w-3" />
          <span>Quick start:</span>
        </span>
        {TIME_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => emit(startDate, preset.value, endDate, endTime)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
              startTime === preset.value
                ? 'border-[#C01E30] bg-[#C01E30]/10 text-[#C01E30]'
                : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {previewStartIso && (
        <div className="text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl px-3 py-2 inline-flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--text-muted)]">Scheduled:</span>
          <span className="text-[var(--color-2-mood)] font-semibold">
            {formatEventDateTimeIST(previewStartIso)}
          </span>
          {previewEndIso && (
            <>
              <span className="text-[var(--text-muted)]">→</span>
              <span className="text-[var(--color-2-mood)] font-semibold">
                {formatEventDateTimeIST(previewEndIso)}
              </span>
            </>
          )}
          <span className="text-[11px] text-[var(--text-muted)]">(IST)</span>
        </div>
      )}
    </div>
  );
}
