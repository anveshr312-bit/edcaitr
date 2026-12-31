export const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats an ISO timestamp as a date+time string in IST (Asia/Kolkata),
 * never drifting to UTC on Vercel/Node servers.
 */
export function formatEventDateTimeIST(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }
): string {
  if (!iso) return 'Schedule TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Schedule TBA';
  return d.toLocaleString('en-IN', {
    ...options,
    timeZone: IST_TIMEZONE,
  });
}

export function formatEventDateIST(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }
): string {
  if (!iso) return 'Date to be announced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date to be announced';
  return d.toLocaleDateString('en-IN', {
    ...options,
    timeZone: IST_TIMEZONE,
  });
}

export function formatEventTimeIST(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }
): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('en-IN', {
    ...options,
    timeZone: IST_TIMEZONE,
  });
}

/**
 * Converts an ISO timestamp to `YYYY-MM-DDTHH:mm` in IST for `<input type="datetime-local">`.
 */
export function toDatetimeLocalIST(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

/**
 * Converts a `<input type="datetime-local">` value (interpreted as IST +05:30)
 * to a UTC ISO string for Postgres storage.
 * If only a date (`YYYY-MM-DD`) is provided without a time, defaults to `09:00` IST.
 */
export function fromDatetimeLocalIST(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Already includes timezone offset or Z
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  // Date only (YYYY-MM-DD) -> default to 09:00 AM IST
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T09:00:00+05:30`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  // Datetime local without seconds (YYYY-MM-DDTHH:mm)
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+05:30`
    : `${trimmed}+05:30`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
