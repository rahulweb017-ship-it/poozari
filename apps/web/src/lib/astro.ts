import { formatTimeIn, type AstroLang, type Place } from '@poozari/shared';

/** The provider answers in English and Hindi; other site languages read English. */
export function astroLang(locale: string): AstroLang {
  return locale === 'hi' ? 'hi' : 'en';
}

function intlLocale(locale: string): string {
  return locale === 'hi' ? 'hi-IN' : locale === 'en' ? 'en-IN' : locale;
}

/** "6:25 am" in the place's own time zone. */
export function timeAt(iso: string | null | undefined, tz: string, locale: string): string {
  return formatTimeIn(iso, tz, intlLocale(locale));
}

/** "6:25 am – 7:46 am", or a dash when unknown. */
export function windowAt(w: { start: string; end: string } | null | undefined, tz: string, locale: string): string {
  if (!w) return '—';
  return `${timeAt(w.start, tz, locale)} – ${timeAt(w.end, tz, locale)}`;
}

/** "Monday, 30 November 2026" for a YYYY-MM-DD date. */
export function longDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "30 Nov" for a YYYY-MM-DD date. */
export function shortDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** "December" for a month number. */
export function monthName(year: number, month: number, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

/** "1 Jan 1990, 2:30 pm" for an ISO timestamp, as a date only. */
export function dayFromIso(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

export function placeName(p: Place, locale: string): string {
  return locale === 'hi' ? p.nameHi : p.name;
}
