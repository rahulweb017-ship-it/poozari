import type {
  AstroLang,
  AstroSource,
  BirthInput,
  ChartStyle,
  ChartType,
  GeoPlace,
  Kundli,
  KundliMatch,
  PanchangDay,
  PanchangSpan,
  RashifalDay,
} from '@poozari/shared';

/** The slice of a panchang the month calendar needs, one cheap call per day. */
export interface PanchangLite {
  date: string;
  tithi: PanchangSpan & { paksha: string };
  nakshatra: PanchangSpan;
  sunrise: string | null;
  sunset: string | null;
}

/**
 * Where astrology answers come from. Implementations map their own response
 * shapes onto the shared DTOs and never leak vendor fields.
 *
 * Methods are pure lookups: caching, rate limiting and validation live in
 * AstrologyService, so a provider can be swapped without repeating them.
 */
export interface AstrologyProvider {
  readonly source: AstroSource;
  panchang(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangDay>;
  panchangLite(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangLite>;
  kundli(birth: BirthInput, lang: AstroLang): Promise<Kundli>;
  /** Raw SVG; the service sanitises it before anyone sees it. */
  chartSvg(birth: BirthInput, chartType: ChartType, style: ChartStyle, lang: AstroLang): Promise<string>;
  match(girl: BirthInput, boy: BirthInput, lang: AstroLang): Promise<KundliMatch>;
  /** All twelve signs for one date. */
  dailyRashifal(date: string, lang: AstroLang): Promise<RashifalDay>;
}

export const ASTROLOGY_PROVIDER = Symbol('ASTROLOGY_PROVIDER');

/** Disha shool by weekday (0 = Sunday): the direction not to travel in. */
const DISHA_SHOOL: [string, string][] = [
  ['West', 'पश्चिम'],
  ['East', 'पूर्व'],
  ['North', 'उत्तर'],
  ['North', 'उत्तर'],
  ['South', 'दक्षिण'],
  ['West', 'पश्चिम'],
  ['East', 'पूर्व'],
];

export function dishaShool(weekday: number, lang: AstroLang): string {
  return DISHA_SHOOL[weekday][lang === 'hi' ? 1 : 0];
}

/** The Sun is in Uttarayana from Makara to Mithuna (sidereal 270°–90°). */
export function ayanaFor(sunLongitude: number, lang: AstroLang): string {
  const lon = ((sunLongitude % 360) + 360) % 360;
  const north = lon >= 270 || lon < 90;
  if (lang === 'hi') return north ? 'उत्तरायण' : 'दक्षिणायन';
  return north ? 'Uttarayana' : 'Dakshinayana';
}

const LUNAR_MONTHS: { match: RegExp; en: string; hi: string }[] = [
  { match: /^chai/i, en: 'Chaitra', hi: 'चैत्र' },
  { match: /^vai|^bai/i, en: 'Vaishakha', hi: 'वैशाख' },
  { match: /^jy|^jai/i, en: 'Jyeshtha', hi: 'ज्येष्ठ' },
  { match: /^asha|^asad/i, en: 'Ashadha', hi: 'आषाढ़' },
  { match: /^shra|^sra|^sav/i, en: 'Shravana', hi: 'श्रावण' },
  { match: /^bha/i, en: 'Bhadrapada', hi: 'भाद्रपद' },
  { match: /^ashv|^ashw|^asv|^asw/i, en: 'Ashwin', hi: 'आश्विन' },
  { match: /^kar/i, en: 'Kartika', hi: 'कार्तिक' },
  { match: /^marg|^agra/i, en: 'Margashirsha', hi: 'मार्गशीर्ष' },
  { match: /^pau|^pou|^pus/i, en: 'Pausha', hi: 'पौष' },
  { match: /^magh/i, en: 'Magha', hi: 'माघ' },
  { match: /^phal|^fal/i, en: 'Phalguna', hi: 'फाल्गुन' },
];

/**
 * A lunar month name in the reader's language. The calendar endpoint only
 * answers in English, so Hindi comes from this table; anything it doesn't
 * recognise is returned unchanged rather than guessed.
 */
export function lunarMonthName(name: string, leap: boolean, lang: AstroLang): string {
  const found = LUNAR_MONTHS.find((m) => m.match.test(name.trim()));
  const base = found ? (lang === 'hi' ? found.hi : found.en) : name;
  if (!leap) return base;
  return lang === 'hi' ? `अधिक ${base}` : `Adhika ${base}`;
}

/** Which named muhurat a window is, matched in either language. */
export const MUHURAT_MATCH = {
  abhijit: /abhijit|अभिजित/i,
  rahu: /rahu|राहु/i,
  gulika: /gulika|गुलिक/i,
  yamaganda: /yama|यम/i,
};
