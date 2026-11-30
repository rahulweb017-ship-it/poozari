/**
 * Normalised astrology DTOs. The API maps every provider's response onto
 * these shapes, so the web and mobile apps never see a vendor format and the
 * provider can be swapped without touching a page.
 *
 * Every timestamp is ISO 8601 with the offset of the place it was asked for
 * (e.g. "2026-11-30T06:25:00+05:30"); format it in that place's time zone.
 */
import type { FestivalKind } from './enums';

export type AstroLang = 'en' | 'hi';
export const ASTRO_LANGS: AstroLang[] = ['en', 'hi'];

/** Which provider produced a result. "mock" means sample data, not real. */
export type AstroSource = 'prokerala' | 'mock';

export interface GeoPlace {
  name: string;
  lat: number;
  lng: number;
  /** IANA zone, e.g. "Asia/Kolkata". */
  tz: string;
}

export interface TimeWindow {
  start: string;
  end: string;
}

/** A panchang element as it stands at sunrise, and when it gives way. */
export interface PanchangSpan {
  name: string;
  /** When it ends; null when unknown. */
  endsAt: string | null;
}

export interface MuhuratGroup {
  name: string;
  windows: TimeWindow[];
}

export interface SamvatYear {
  year: number;
  name: string;
}

export interface PanchangDay {
  /** YYYY-MM-DD, local to the place. */
  date: string;
  place: GeoPlace;
  lang: AstroLang;
  source: AstroSource;
  vaara: string;
  tithi: PanchangSpan & { paksha: string };
  nakshatra: PanchangSpan;
  yoga: PanchangSpan;
  karana: PanchangSpan;
  sunrise: string | null;
  sunset: string | null;
  moonrise: string | null;
  moonset: string | null;
  abhijitMuhurat: TimeWindow | null;
  rahuKaal: TimeWindow | null;
  gulikaKaal: TimeWindow | null;
  yamagandaKaal: TimeWindow | null;
  /** Every auspicious and inauspicious window the provider reports. */
  auspicious: MuhuratGroup[];
  inauspicious: MuhuratGroup[];
  monthAmanta: string | null;
  monthPurnimanta: string | null;
  vikramSamvat: SamvatYear | null;
  shakaSamvat: SamvatYear | null;
  sunSign: string | null;
  moonSign: string | null;
  ritu: string | null;
  ayana: string | null;
  dishaShool: string | null;
}

/** The small slice of a day the month calendar shows. */
export interface PanchangMonthDay {
  date: string;
  tithi: PanchangSpan & { paksha: string };
  nakshatra: PanchangSpan;
  sunrise: string | null;
  sunset: string | null;
  /** Observances that follow from the sunrise tithi itself (Ekadashi, Purnima, Amavasya). */
  observances: FestivalKind[];
  festivals: FestivalSummary[];
}

export interface PanchangMonth {
  year: number;
  month: number;
  place: GeoPlace;
  lang: AstroLang;
  source: AstroSource;
  days: PanchangMonthDay[];
}

/* ------------------------------- Kundli ------------------------------- */

/** What a kundli is computed from. Date and time are local to the birth place. */
export interface BirthInput {
  name?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'UNSPECIFIED';
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 24-hour */
  time: string;
  placeName: string;
  lat: number;
  lng: number;
  tz: string;
}

export interface PlanetPlacement {
  id: number;
  name: string;
  sign: string;
  signLord: string | null;
  /** Degrees within the sign, 0–30. */
  degree: number;
  /** Sidereal longitude, 0–360. */
  longitude: number;
  /** House counted from the ascendant, 1–12; null when unknown. */
  house: number | null;
  nakshatra: string;
  nakshatraPada: number;
  retrograde: boolean;
}

export interface DashaPeriod {
  planet: string;
  start: string;
  end: string;
  antardashas: { planet: string; start: string; end: string }[];
}

export interface DoshaResult {
  present: boolean;
  /** Short label such as "Partial" or "Anant"; empty when not given. */
  type: string;
  description: string;
  exceptions: string[];
  remedies: string[];
}

export interface YogaGroup {
  name: string;
  description: string;
  yogas: { name: string; present: boolean; description: string }[];
}

export interface NakshatraProfile {
  deity: string;
  ganam: string;
  symbol: string;
  animalSign: string;
  nadi: string;
  color: string;
  bestDirection: string;
  syllables: string;
  birthStone: string;
  gender: string;
  planet: string;
  enemyYoni: string;
}

export interface Kundli {
  birth: BirthInput;
  lang: AstroLang;
  source: AstroSource;
  ascendant: { sign: string; degree: number } | null;
  moonSign: string;
  sunSign: string;
  /** Western sun sign, for readers who know theirs. */
  zodiac: string | null;
  nakshatra: { name: string; pada: number; lord: string };
  nakshatraProfile: NakshatraProfile | null;
  planets: PlanetPlacement[];
  dashaBalance: { planet: string; duration: string; description: string } | null;
  dashas: DashaPeriod[];
  mangalDosha: DoshaResult | null;
  kaalSarpDosha: DoshaResult | null;
  sadeSati: (DoshaResult & { phase: string }) | null;
  yogas: YogaGroup[];
}

export const CHART_TYPES = ['lagna', 'navamsa', 'moon'] as const;
export type ChartType = (typeof CHART_TYPES)[number];
export const CHART_STYLES = ['north', 'south'] as const;
export type ChartStyle = (typeof CHART_STYLES)[number];

export interface KundliChart {
  chartType: ChartType;
  style: ChartStyle;
  /** Sanitised SVG markup. */
  svg: string;
  source: AstroSource;
}

/* ------------------------------ Matching ------------------------------ */

export interface Koota {
  name: string;
  girl: string;
  boy: string;
  obtained: number;
  max: number;
  description: string;
}

export interface MatchPerson {
  nakshatra: string;
  rasi: string;
  mangalDosha: { present: boolean; type: string; description: string } | null;
}

export interface KundliMatch {
  lang: AstroLang;
  source: AstroSource;
  total: number;
  max: number;
  kootas: Koota[];
  girl: MatchPerson;
  boy: MatchPerson;
  /** The provider's own reading of the result: its type ("good", "bad", …) and wording. */
  verdict: { type: string; description: string };
  exceptions: string[];
}

/* ------------------------------ Rashifal ------------------------------ */

export interface RashifalPrediction {
  /** general | health | career | love */
  type: string;
  text: string;
}

export interface Rashifal {
  sign: RashiSlug;
  date: string;
  predictions: RashifalPrediction[];
}

export interface RashifalDay {
  date: string;
  lang: AstroLang;
  /**
   * The language the text is actually in. The provider only writes horoscopes
   * in English, so a Hindi request can come back as "en".
   */
  textLang: AstroLang;
  source: AstroSource;
  signs: Rashifal[];
}

/** The twelve moon signs, in order from Mesha. */
export const RASHIS = [
  { slug: 'aries', en: 'Aries', vedic: 'Mesha', hi: 'मेष', symbol: '♈' },
  { slug: 'taurus', en: 'Taurus', vedic: 'Vrishabha', hi: 'वृषभ', symbol: '♉' },
  { slug: 'gemini', en: 'Gemini', vedic: 'Mithuna', hi: 'मिथुन', symbol: '♊' },
  { slug: 'cancer', en: 'Cancer', vedic: 'Karka', hi: 'कर्क', symbol: '♋' },
  { slug: 'leo', en: 'Leo', vedic: 'Simha', hi: 'सिंह', symbol: '♌' },
  { slug: 'virgo', en: 'Virgo', vedic: 'Kanya', hi: 'कन्या', symbol: '♍' },
  { slug: 'libra', en: 'Libra', vedic: 'Tula', hi: 'तुला', symbol: '♎' },
  { slug: 'scorpio', en: 'Scorpio', vedic: 'Vrishchika', hi: 'वृश्चिक', symbol: '♏' },
  { slug: 'sagittarius', en: 'Sagittarius', vedic: 'Dhanu', hi: 'धनु', symbol: '♐' },
  { slug: 'capricorn', en: 'Capricorn', vedic: 'Makara', hi: 'मकर', symbol: '♑' },
  { slug: 'aquarius', en: 'Aquarius', vedic: 'Kumbha', hi: 'कुंभ', symbol: '♒' },
  { slug: 'pisces', en: 'Pisces', vedic: 'Meena', hi: 'मीन', symbol: '♓' },
] as const;
export type RashiSlug = (typeof RASHIS)[number]['slug'];
export const RASHI_SLUGS = RASHIS.map((r) => r.slug) as RashiSlug[];

/** The 27 nakshatras, in order from Ashwini: [English, Hindi]. */
export const NAKSHATRAS: readonly (readonly [string, string])[] = [
  ['Ashwini', 'अश्विनी'],
  ['Bharani', 'भरणी'],
  ['Krittika', 'कृत्तिका'],
  ['Rohini', 'रोहिणी'],
  ['Mrigashira', 'मृगशिरा'],
  ['Ardra', 'आर्द्रा'],
  ['Punarvasu', 'पुनर्वसु'],
  ['Pushya', 'पुष्य'],
  ['Ashlesha', 'आश्लेषा'],
  ['Magha', 'मघा'],
  ['Purva Phalguni', 'पूर्वा फाल्गुनी'],
  ['Uttara Phalguni', 'उत्तरा फाल्गुनी'],
  ['Hasta', 'हस्त'],
  ['Chitra', 'चित्रा'],
  ['Swati', 'स्वाति'],
  ['Vishakha', 'विशाखा'],
  ['Anuradha', 'अनुराधा'],
  ['Jyeshtha', 'ज्येष्ठा'],
  ['Mula', 'मूल'],
  ['Purva Ashadha', 'पूर्वाषाढ़ा'],
  ['Uttara Ashadha', 'उत्तराषाढ़ा'],
  ['Shravana', 'श्रवण'],
  ['Dhanishta', 'धनिष्ठा'],
  ['Shatabhisha', 'शतभिषा'],
  ['Purva Bhadrapada', 'पूर्वा भाद्रपद'],
  ['Uttara Bhadrapada', 'उत्तरा भाद्रपद'],
  ['Revati', 'रेवती'],
];

/** Nakshatra and pada for a sidereal longitude (0–360). */
export function nakshatraAt(longitude: number, lang: AstroLang = 'en') {
  const span = 360 / 27;
  const lon = ((longitude % 360) + 360) % 360;
  const index = Math.min(26, Math.floor(lon / span));
  const pada = Math.min(4, Math.floor((lon - index * span) / (span / 4)) + 1);
  return { name: NAKSHATRAS[index][lang === 'hi' ? 1 : 0], pada, index };
}

/* ------------------------------ Festivals ----------------------------- */

export interface FestivalSummary {
  id: string;
  name: string;
  nameHi: string;
  slug: string;
  kind: FestivalKind;
  /** YYYY-MM-DD */
  date: string | null;
  dateEnd: string | null;
}

export interface Festival extends FestivalSummary {
  description: string;
  descriptionHi: string;
  imageUrl: string | null;
  /** Pujas tied to this festival, for a "book a puja" link. */
  pujas: { slug: string; title: string; titleHi: string | null }[];
}

/* --------------------------- Saved profiles --------------------------- */

export interface KundliProfile extends BirthInput {
  id: string;
  label: string;
  name: string;
  isSelf: boolean;
  createdAt: string;
}

export const MAX_KUNDLI_PROFILES = 20;
