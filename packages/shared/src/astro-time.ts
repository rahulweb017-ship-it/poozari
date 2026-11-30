/**
 * Date and time-zone helpers for the astrology tools. They work in any IANA
 * zone through Intl, so birth times abroad (with daylight saving) resolve to
 * the right UTC offset without a date library.
 */

const pad = (n: number) => String(Math.abs(Math.trunc(n))).padStart(2, '0');

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Offset of `tz` from UTC at `instant`, in minutes (IST is +330). */
export function tzOffsetMinutes(tz: string, instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** "+05:30" for 330. */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  return `${sign}${pad(minutes / 60)}:${pad(minutes % 60)}`;
}

/**
 * A local wall-clock time in `tz` as ISO 8601 with its real offset,
 * e.g. ("1990-08-15", "14:30", "Asia/Kolkata") → "1990-08-15T14:30:00+05:30".
 */
export function localToIso(date: string, time: string, tz: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset even on a daylight-saving changeover day.
  const first = tzOffsetMinutes(tz, new Date(wallAsUtc));
  const offset = tzOffsetMinutes(tz, new Date(wallAsUtc - first * 60000));
  return `${date}T${pad(hh)}:${pad(mm)}:00${formatOffset(offset)}`;
}

/** Today's date (YYYY-MM-DD) in `tz`. */
export function todayIn(tz: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Calendar arithmetic on a YYYY-MM-DD string. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Weekday (0 = Sunday) of a YYYY-MM-DD date. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True when the string is a real calendar date (rejects 2026-02-30). */
export function isRealDate(date: string): boolean {
  if (!ISO_DATE.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const back = new Date(Date.UTC(y, m - 1, d));
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d;
}

/** "6:25 AM" for an ISO timestamp, shown in the place's own zone. */
export function formatTimeIn(iso: string | null | undefined, tz: string, locale = 'en-IN'): string {
  if (!iso) return '—';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(at);
}

/** Calendar date (YYYY-MM-DD) of an ISO timestamp in `tz`. */
export function dateIn(iso: string, tz: string): string {
  return todayIn(tz, new Date(iso));
}
