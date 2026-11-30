import {
  addDays,
  localToIso,
  nakshatraAt,
  RASHIS,
  weekdayOf,
  type AstroLang,
  type BirthInput,
  type ChartStyle,
  type ChartType,
  type DashaPeriod,
  type GeoPlace,
  type Kundli,
  type KundliMatch,
  type PanchangDay,
  type PlanetPlacement,
  type RashifalDay,
  type TimeWindow,
} from '@poozari/shared';
import { AstrologyProvider, ayanaFor, dishaShool, PanchangLite } from './astrology.provider';

/**
 * Sample data for development and tests, used when no provider keys are set.
 *
 * Deterministic: the same question always gets the same answer. Where it is
 * cheap to be roughly right it is (tithi from the mean lunar phase, Rahu
 * Kaal from the weekday, Vimshottari dasha from the moon's nakshatra), but
 * none of it is fit to publish: every result says `source: "mock"` and the
 * pages label it as sample data.
 */
export class MockAstrologyProvider implements AstrologyProvider {
  readonly source = 'mock' as const;

  async panchang(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangDay> {
    const lite = await this.panchangLite(date, place, lang);
    const rand = rng(`panchang:${date}:${place.lat}:${place.lng}`);
    const weekday = weekdayOf(date);
    const { sunriseMin, sunsetMin } = solarDay(date, place.lat);
    const part = (sunsetMin - sunriseMin) / 8;
    const window = (index: number): TimeWindow => ({
      start: at(date, sunriseMin + part * (index - 1), place.tz),
      end: at(date, sunriseMin + part * index, place.tz),
    });
    const noon = (sunriseMin + sunsetMin) / 2;
    const abhijit = { start: at(date, noon - 24, place.tz), end: at(date, noon + 24, place.tz) };
    const rahu = window(RAHU_PART[weekday]);
    const gulika = window(GULIKA_PART[weekday]);
    const yamaganda = window(YAMAGANDA_PART[weekday]);
    const l = lang === 'hi' ? 1 : 0;
    const sunLon = ((dayOfYear(date) - 105 + 365) % 365) * (360 / 365);
    const moonLon = (sunLon + lunarElongation(date)) % 360;
    const saka = Number(date.slice(0, 4)) - 78;

    return {
      date,
      place,
      lang,
      source: this.source,
      vaara: VAARA[weekday][l],
      tithi: lite.tithi,
      nakshatra: lite.nakshatra,
      yoga: { name: pick(rand, YOGAS)[l], endsAt: at(date, sunriseMin + 300 + rand() * 600, place.tz) },
      karana: { name: pick(rand, KARANAS)[l], endsAt: at(date, sunriseMin + 120 + rand() * 300, place.tz) },
      sunrise: lite.sunrise,
      sunset: lite.sunset,
      moonrise: at(date, (sunriseMin + lunarElongation(date) * 2) % 1440, place.tz),
      moonset: at(date, (sunriseMin + lunarElongation(date) * 2 + 720) % 1440, place.tz),
      abhijitMuhurat: abhijit,
      rahuKaal: rahu,
      gulikaKaal: gulika,
      yamagandaKaal: yamaganda,
      auspicious: [{ name: lang === 'hi' ? 'अभिजित मुहूर्त' : 'Abhijit Muhurat', windows: [abhijit] }],
      inauspicious: [
        { name: lang === 'hi' ? 'राहु काल' : 'Rahu', windows: [rahu] },
        { name: lang === 'hi' ? 'यमगण्ड' : 'Yamaganda', windows: [yamaganda] },
        { name: lang === 'hi' ? 'गुलिक काल' : 'Gulika', windows: [gulika] },
      ],
      monthAmanta: pick(rand, MONTHS)[l],
      monthPurnimanta: pick(rand, MONTHS)[l],
      vikramSamvat: { year: saka + 135, name: 'Raudra' },
      shakaSamvat: { year: saka, name: 'Prabhava' },
      sunSign: signName(Math.floor(sunLon / 30), lang),
      moonSign: signName(Math.floor(moonLon / 30), lang),
      ritu: RITUS[Math.floor(((dayOfYear(date) + 285) % 365) / 61) % 6][l],
      ayana: ayanaFor(sunLon, lang),
      dishaShool: dishaShool(weekday, lang),
    };
  }

  async panchangLite(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangLite> {
    const { sunriseMin, sunsetMin } = solarDay(date, place.lat);
    const elongation = lunarElongation(date);
    const tithiIndex = Math.floor(elongation / 12); // 0..29
    const intoTithi = (elongation % 12) / 12;
    const tithiEndsMin = sunriseMin + (1 - intoTithi) * 1417; // a tithi averages ~23.6h
    const shukla = tithiIndex < 15;
    const l = lang === 'hi' ? 1 : 0;
    const name = tithiIndex === 14 ? TITHIS[14][l] : tithiIndex === 29 ? AMAVASYA[l] : TITHIS[tithiIndex % 15][l];
    const sunLon = ((dayOfYear(date) - 105 + 365) % 365) * (360 / 365);
    const nak = nakshatraAt((sunLon + elongation) % 360, lang);
    return {
      date,
      tithi: {
        name,
        paksha: shukla ? PAKSHA[0][l] : PAKSHA[1][l],
        endsAt: at(date, tithiEndsMin, place.tz),
      },
      nakshatra: { name: nak.name, endsAt: at(date, sunriseMin + 200 + ((nak.index * 97) % 900), place.tz) },
      sunrise: at(date, sunriseMin, place.tz),
      sunset: at(date, sunsetMin, place.tz),
    };
  }

  async kundli(birth: BirthInput, lang: AstroLang): Promise<Kundli> {
    const rand = rng(`kundli:${birth.date}:${birth.time}:${birth.lat}:${birth.lng}`);
    const l = lang === 'hi' ? 1 : 0;
    const ascLon = rand() * 360;
    const ascSign = Math.floor(ascLon / 30);
    const planets = mockPlanets(rand, ascSign, lang);
    const moon = planets.find((p) => p.id === 1) as PlanetPlacement;
    const sun = planets.find((p) => p.id === 0) as PlanetPlacement;
    const mars = planets.find((p) => p.id === 2) as PlanetPlacement;
    const nak = nakshatraAt(moon.longitude, lang);
    const lordIndex = nak.index % 9;
    const marsDosha = [1, 2, 4, 7, 8, 12].includes(mars.house ?? 0);
    const rahu = planets.find((p) => p.id === 101) as PlanetPlacement;
    const kaalSarp = planets
      .filter((p) => p.id < 100)
      .every((p) => ((p.longitude - rahu.longitude + 360) % 360) < 180);

    return {
      birth,
      lang,
      source: this.source,
      ascendant: { sign: signName(ascSign, lang), degree: round2(ascLon % 30) },
      moonSign: moon.sign,
      sunSign: sun.sign,
      zodiac: RASHIS[(Math.floor(sun.longitude / 30) + 1) % 12].en,
      nakshatra: { name: nak.name, pada: nak.pada, lord: DASHA_LORDS[lordIndex][l] },
      nakshatraProfile: null,
      planets,
      dashaBalance: null,
      dashas: vimshottari(birth, moon.longitude, lang),
      mangalDosha: {
        present: marsDosha,
        type: marsDosha ? (lang === 'hi' ? 'आंशिक' : 'Partial') : '',
        description: marsDosha
          ? lang === 'hi'
            ? 'नमूना डेटा: मंगल ऐसे भाव में है जो मांगलिक दोष बनाता है।'
            : 'Sample data: Mars sits in a house that forms Mangal dosha.'
          : lang === 'hi'
            ? 'नमूना डेटा: कोई मांगलिक दोष नहीं।'
            : 'Sample data: no Mangal dosha.',
        exceptions: [],
        remedies: marsDosha ? [lang === 'hi' ? 'मंगलवार को हनुमान पूजा' : 'Hanuman puja on Tuesdays'] : [],
      },
      kaalSarpDosha: {
        present: kaalSarp,
        type: kaalSarp ? 'Anant' : '',
        description: lang === 'hi' ? 'नमूना डेटा।' : 'Sample data.',
        exceptions: [],
        remedies: [],
      },
      sadeSati: {
        present: false,
        phase: '',
        type: '',
        description: lang === 'hi' ? 'नमूना डेटा: अभी साढ़ेसाती नहीं।' : 'Sample data: not in Sade Sati now.',
        exceptions: [],
        remedies: [],
      },
      yogas: [
        {
          name: lang === 'hi' ? 'प्रमुख योग' : 'Major yogas',
          description: lang === 'hi' ? 'नमूना डेटा।' : 'Sample data.',
          yogas: [
            { name: 'Gaja Kesari', present: rand() > 0.5, description: lang === 'hi' ? 'गुरु और चंद्र का योग।' : 'Jupiter in a kendra from the Moon.' },
            { name: 'Budha Aditya', present: rand() > 0.5, description: lang === 'hi' ? 'सूर्य और बुध साथ।' : 'Sun and Mercury together.' },
          ],
        },
      ],
    };
  }

  async chartSvg(birth: BirthInput, chartType: ChartType, style: ChartStyle, lang: AstroLang): Promise<string> {
    const kundli = await this.kundli(birth, lang);
    const ascLon = RASHIS.findIndex((r) => [r.vedic, r.hi].includes(kundli.ascendant?.sign as never)) * 30;
    const signOf = (lon: number) =>
      chartType === 'navamsa' ? Math.floor((lon * 9) / 30) % 12 : Math.floor(lon / 30);
    const moon = kundli.planets.find((p) => p.id === 1) as PlanetPlacement;
    const firstSign = chartType === 'moon' ? signOf(moon.longitude) : signOf(ascLon + 1);
    const bySign = new Map<number, string[]>();
    for (const p of kundli.planets) {
      const s = signOf(p.longitude);
      bySign.set(s, [...(bySign.get(s) ?? []), p.name.slice(0, 2)]);
    }
    return style === 'south' ? southChart(bySign, firstSign) : northChart(bySign, firstSign);
  }

  async match(girl: BirthInput, boy: BirthInput, lang: AstroLang): Promise<KundliMatch> {
    const rand = rng(`match:${girl.date}${girl.time}${girl.lat}:${boy.date}${boy.time}${boy.lat}`);
    const l = lang === 'hi' ? 1 : 0;
    const kootas = KOOTAS.map(([en, hi, max]) => {
      const obtained = Math.round(rand() * max * 2) / 2;
      return {
        name: l ? hi : en,
        girl: pick(rand, TITHIS)[l],
        boy: pick(rand, TITHIS)[l],
        obtained,
        max,
        description: lang === 'hi' ? 'नमूना डेटा।' : 'Sample data.',
      };
    });
    const total = kootas.reduce((sum, k) => sum + k.obtained, 0);
    const [girlK, boyK] = await Promise.all([this.kundli(girl, lang), this.kundli(boy, lang)]);
    const person = (k: Kundli) => ({
      nakshatra: k.nakshatra.name,
      rasi: k.moonSign,
      mangalDosha: k.mangalDosha
        ? { present: k.mangalDosha.present, type: k.mangalDosha.type, description: k.mangalDosha.description }
        : null,
    });
    const type = total < 18 ? 'bad' : total < 25 ? 'average' : total < 33 ? 'good' : 'excellent';
    return {
      lang,
      source: this.source,
      total,
      max: 36,
      kootas,
      girl: person(girlK),
      boy: person(boyK),
      verdict: {
        type,
        description:
          lang === 'hi'
            ? `नमूना डेटा: 36 में से ${total} गुण मिले।`
            : `Sample data: ${total} of 36 gunas match.`,
      },
      exceptions: [],
    };
  }

  async dailyRashifal(date: string, lang: AstroLang): Promise<RashifalDay> {
    const l = lang === 'hi' ? 1 : 0;
    return {
      date,
      lang,
      textLang: lang,
      source: this.source,
      signs: RASHIS.map((r) => {
        const rand = rng(`rashifal:${date}:${r.slug}`);
        return {
          sign: r.slug,
          date,
          predictions: (['general', 'career', 'love', 'health'] as const).map((type) => ({
            type,
            text: pick(rand, PREDICTIONS[type])[l],
          })),
        };
      }),
    };
  }
}

/* ------------------------------ helpers ------------------------------ */

/** Seeded PRNG (mulberry32 over an FNV-1a hash of the seed). */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)];
const round2 = (n: number) => Math.round(n * 100) / 100;

function dayOfYear(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
}

/** Moon minus Sun in degrees at local noon, from the mean synodic month. */
function lunarElongation(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const days = (Date.UTC(y, m - 1, d, 6, 30) - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  const synodic = 29.530588853;
  return ((((days % synodic) + synodic) % synodic) / synodic) * 360;
}

/** Rough sunrise/sunset in local minutes, varying with season and latitude. */
function solarDay(date: string, lat: number) {
  const swing = 0.55 * Math.cos((2 * Math.PI * (dayOfYear(date) + 10)) / 365) * Math.min(Math.abs(lat), 60) / 20;
  const halfDay = 6 * 60 - swing * 60 * Math.sign(lat || 1);
  const noon = 12 * 60 + 10;
  return { sunriseMin: Math.round(noon - halfDay), sunsetMin: Math.round(noon + halfDay) };
}

/** Local minutes past midnight on `date` in `tz`, as ISO with offset. */
function at(date: string, minutes: number, tz: string): string {
  const whole = Math.round(minutes);
  const dayShift = Math.floor(whole / 1440);
  const m = ((whole % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return localToIso(addDays(date, dayShift), `${hh}:${mm}`, tz);
}

function signName(index: number, lang: AstroLang): string {
  const r = RASHIS[((index % 12) + 12) % 12];
  return lang === 'hi' ? r.hi : r.vedic;
}

const PLANETS: [number, string, string][] = [
  [0, 'Sun', 'सूर्य'],
  [1, 'Moon', 'चंद्र'],
  [2, 'Mars', 'मंगल'],
  [3, 'Mercury', 'बुध'],
  [4, 'Jupiter', 'गुरु'],
  [5, 'Venus', 'शुक्र'],
  [6, 'Saturn', 'शनि'],
  [101, 'Rahu', 'राहु'],
  [102, 'Ketu', 'केतु'],
];
const SIGN_LORDS = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];

function mockPlanets(rand: () => number, ascSign: number, lang: AstroLang): PlanetPlacement[] {
  const l = lang === 'hi' ? 2 : 1;
  const sun = rand() * 360;
  const rahu = rand() * 360;
  const longitudes: Record<number, number> = {
    0: sun,
    1: rand() * 360,
    2: rand() * 360,
    3: (sun + (rand() - 0.5) * 56 + 360) % 360,
    4: rand() * 360,
    5: (sun + (rand() - 0.5) * 92 + 360) % 360,
    6: rand() * 360,
    101: rahu,
    102: (rahu + 180) % 360,
  };
  return PLANETS.map((p) => {
    const lon = round2(longitudes[p[0]]);
    const sign = Math.floor(lon / 30);
    const nak = nakshatraAt(lon, lang);
    const lord = PLANETS.find((x) => x[0] === SIGN_LORDS[sign]) as [number, string, string];
    return {
      id: p[0],
      name: p[l] as string,
      sign: signName(sign, lang),
      signLord: lord[l] as string,
      degree: round2(lon % 30),
      longitude: lon,
      house: ((sign - ascSign + 12) % 12) + 1,
      nakshatra: nak.name,
      nakshatraPada: nak.pada,
      retrograde: p[0] >= 101 || (p[0] > 1 && rand() < 0.15),
    };
  });
}

/** Vimshottari mahadasha order and years, from Ketu. */
const DASHA_LORDS: [string, string, number][] = [
  ['Ketu', 'केतु', 7],
  ['Venus', 'शुक्र', 20],
  ['Sun', 'सूर्य', 6],
  ['Moon', 'चंद्र', 10],
  ['Mars', 'मंगल', 7],
  ['Rahu', 'राहु', 18],
  ['Jupiter', 'गुरु', 16],
  ['Saturn', 'शनि', 19],
  ['Mercury', 'बुध', 17],
];
const YEAR_MS = 365.25 * 86400000;

function vimshottari(birth: BirthInput, moonLon: number, lang: AstroLang): DashaPeriod[] {
  const l = lang === 'hi' ? 1 : 0;
  const nak = nakshatraAt(moonLon);
  const span = 360 / 27;
  const elapsed = (moonLon % span) / span;
  const first = nak.index % 9;
  const birthMs = new Date(localToIso(birth.date, birth.time, birth.tz)).getTime();
  let cursor = birthMs - DASHA_LORDS[first][2] * elapsed * YEAR_MS;
  const periods: DashaPeriod[] = [];
  for (let i = 0; i < 9; i++) {
    const [en, hi, years] = DASHA_LORDS[(first + i) % 9];
    const start = cursor;
    const end = start + years * YEAR_MS;
    let sub = start;
    const antardashas = Array.from({ length: 9 }, (_, j) => {
      const lord = DASHA_LORDS[(first + i + j) % 9];
      const s = sub;
      sub += ((years * lord[2]) / 120) * YEAR_MS;
      return { planet: lord[l] as string, start: new Date(s).toISOString(), end: new Date(sub).toISOString() };
    });
    periods.push({ planet: l ? hi : en, start: new Date(start).toISOString(), end: new Date(end).toISOString(), antardashas });
    cursor = end;
  }
  return periods;
}

/** North Indian chart: houses fixed, signs rotate from the first house. */
function northChart(bySign: Map<number, string[]>, firstSign: number): string {
  const centres: [number, number][] = [
    [200, 110], [100, 45], [45, 100], [110, 200], [45, 300], [100, 355],
    [200, 290], [300, 355], [355, 300], [290, 200], [355, 100], [300, 45],
  ];
  const cells = centres
    .map(([x, y], house) => {
      const sign = (firstSign + house) % 12;
      const planets = (bySign.get(sign) ?? []).join(' ');
      return `<text x="${x}" y="${y - 12}" class="n">${sign + 1}</text><text x="${x}" y="${y + 8}" class="p">${esc(planets)}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><style>.n{font:11px sans-serif;fill:#b45309;text-anchor:middle}.p{font:bold 13px sans-serif;fill:#1f2937;text-anchor:middle}</style><rect x="2" y="2" width="396" height="396" fill="#fffbeb" stroke="#b45309" stroke-width="2"/><path d="M2 2L398 398M398 2L2 398M200 2L398 200L200 398L2 200Z" fill="none" stroke="#b45309" stroke-width="1.5"/>${cells}</svg>`;
}

/** South Indian chart: signs fixed in a ring, the first house marked. */
function southChart(bySign: Map<number, string[]>, firstSign: number): string {
  const cell: [number, number][] = [
    [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0],
  ];
  const boxes = cell
    .map(([cx, cy], sign) => {
      const x = cx * 100;
      const y = cy * 100;
      const planets = (bySign.get(sign) ?? []).join(' ');
      const asc = sign === firstSign ? `<path d="M${x + 2} ${y + 22}L${x + 22} ${y + 2}" stroke="#b45309" stroke-width="2"/>` : '';
      return `<rect x="${x}" y="${y}" width="100" height="100" fill="#fffbeb" stroke="#b45309"/>${asc}<text x="${x + 92}" y="${y + 16}" class="n">${sign + 1}</text><text x="${x + 50}" y="${y + 56}" class="p">${esc(planets)}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><style>.n{font:11px sans-serif;fill:#b45309;text-anchor:end}.p{font:bold 13px sans-serif;fill:#1f2937;text-anchor:middle}</style>${boxes}</svg>`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

// Day part (1–8, sunrise to sunset) each window falls in, by weekday from Sunday.
const RAHU_PART = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1];

const VAARA: [string, string][] = [
  ['Sunday', 'रविवार'],
  ['Monday', 'सोमवार'],
  ['Tuesday', 'मंगलवार'],
  ['Wednesday', 'बुधवार'],
  ['Thursday', 'गुरुवार'],
  ['Friday', 'शुक्रवार'],
  ['Saturday', 'शनिवार'],
];
const PAKSHA: [string, string][] = [
  ['Shukla Paksha', 'शुक्ल पक्ष'],
  ['Krishna Paksha', 'कृष्ण पक्ष'],
];
const TITHIS: [string, string][] = [
  ['Pratipada', 'प्रतिपदा'],
  ['Dwitiya', 'द्वितीया'],
  ['Tritiya', 'तृतीया'],
  ['Chaturthi', 'चतुर्थी'],
  ['Panchami', 'पंचमी'],
  ['Shashthi', 'षष्ठी'],
  ['Saptami', 'सप्तमी'],
  ['Ashtami', 'अष्टमी'],
  ['Navami', 'नवमी'],
  ['Dashami', 'दशमी'],
  ['Ekadashi', 'एकादशी'],
  ['Dwadashi', 'द्वादशी'],
  ['Trayodashi', 'त्रयोदशी'],
  ['Chaturdashi', 'चतुर्दशी'],
  ['Purnima', 'पूर्णिमा'],
];
const AMAVASYA: [string, string] = ['Amavasya', 'अमावस्या'];
const YOGAS: [string, string][] = [
  ['Vishkambha', 'विष्कुम्भ'],
  ['Priti', 'प्रीति'],
  ['Ayushman', 'आयुष्मान'],
  ['Saubhagya', 'सौभाग्य'],
  ['Shobhana', 'शोभन'],
  ['Siddhi', 'सिद्धि'],
  ['Shiva', 'शिव'],
  ['Indra', 'इन्द्र'],
];
const KARANAS: [string, string][] = [
  ['Bava', 'बव'],
  ['Balava', 'बालव'],
  ['Kaulava', 'कौलव'],
  ['Taitila', 'तैतिल'],
  ['Garaja', 'गर'],
  ['Vanija', 'वणिज'],
  ['Vishti', 'विष्टि'],
];
const MONTHS: [string, string][] = [
  ['Kartika', 'कार्तिक'],
  ['Margashirsha', 'मार्गशीर्ष'],
  ['Pausha', 'पौष'],
];
const RITUS: [string, string][] = [
  ['Vasanta', 'वसंत'],
  ['Grishma', 'ग्रीष्म'],
  ['Varsha', 'वर्षा'],
  ['Sharad', 'शरद'],
  ['Hemanta', 'हेमंत'],
  ['Shishira', 'शिशिर'],
];
const KOOTAS: [string, string, number][] = [
  ['Varna', 'वर्ण', 1],
  ['Vashya', 'वश्य', 2],
  ['Tara', 'तारा', 3],
  ['Yoni', 'योनि', 4],
  ['Graha Maitri', 'ग्रह मैत्री', 5],
  ['Gana', 'गण', 6],
  ['Bhakoot', 'भकूट', 7],
  ['Nadi', 'नाड़ी', 8],
];
const PREDICTIONS: Record<'general' | 'career' | 'love' | 'health', [string, string][]> = {
  general: [
    ['A calm, steady day. Finish what you started before taking on more.', 'शांत और स्थिर दिन। नया शुरू करने से पहले अधूरा काम पूरा करें।'],
    ['Good news may come from family. Keep the evening free.', 'परिवार से शुभ समाचार मिल सकता है। शाम खाली रखें।'],
    ['Patience pays today; avoid hasty decisions.', 'आज धैर्य का फल मिलेगा; जल्दबाज़ी के निर्णय से बचें।'],
  ],
  career: [
    ['A senior notices your effort. Speak up in meetings.', 'वरिष्ठ आपके परिश्रम पर ध्यान देंगे। बैठकों में अपनी बात रखें।'],
    ['Review paperwork twice before signing.', 'हस्ताक्षर से पहले कागज़ात दो बार जाँचें।'],
    ['A good day to plan rather than to launch.', 'शुरुआत से अधिक योजना बनाने का दिन।'],
  ],
  love: [
    ['Small gestures matter more than words today.', 'आज शब्दों से अधिक छोटे-छोटे भाव मायने रखते हैं।'],
    ['Listen first; an old misunderstanding can clear.', 'पहले सुनें; पुरानी गलतफ़हमी दूर हो सकती है।'],
  ],
  health: [
    ['Drink enough water and take a short walk.', 'पर्याप्त पानी पिएँ और थोड़ा टहलें।'],
    ['Rest well; avoid late nights.', 'भरपूर आराम करें; देर रात तक जागने से बचें।'],
  ],
};
