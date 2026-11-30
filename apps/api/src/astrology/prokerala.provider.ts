import { Logger, ServiceUnavailableException, BadGatewayException } from '@nestjs/common';
import {
  localToIso,
  nakshatraAt,
  RASHIS,
  weekdayOf,
  type AstroLang,
  type BirthInput,
  type ChartStyle,
  type ChartType,
  type DoshaResult,
  type GeoPlace,
  type Kundli,
  type KundliMatch,
  type MuhuratGroup,
  type PanchangDay,
  type PanchangSpan,
  type PlanetPlacement,
  type RashifalDay,
  type RashiSlug,
  type TimeWindow,
} from '@poozari/shared';
import {
  AstrologyProvider,
  ayanaFor,
  dishaShool,
  lunarMonthName,
  MUHURAT_MATCH,
  PanchangLite,
} from './astrology.provider';

const BASE_URL = 'https://api.prokerala.com';
/** Lahiri, the ayanamsa Indian almanacs use. */
const AYANAMSA = '1';
const TIMEOUT_MS = 20_000;

/* Response shapes, as documented in the Prokerala v2 reference. Only the
 * fields we read are typed. */
interface Named {
  id: number;
  name: string;
  vedic_name?: string;
}
interface Timed {
  id?: number;
  name: string;
  start: string;
  end: string;
}
interface TithiTiming extends Timed {
  paksha: string;
}
interface Rasi {
  id: number;
  name: string;
  lord?: Named;
}
interface PanchangAdvanced {
  vaara: string;
  nakshatra: Timed[];
  tithi: TithiTiming[];
  karana: Timed[];
  yoga: Timed[];
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
  auspicious_period?: { name: string; period: { start: string; end: string }[] }[];
  inauspicious_period?: { name: string; period: { start: string; end: string }[] }[];
}
interface PlanetPosition {
  id: number;
  name: string;
  longitude: number;
  is_retrograde: boolean;
  position: number;
  degree: number;
  rasi: Rasi;
}
interface CalendarDate {
  calendar_date: { year: number; month: number; day: number; leap: number | boolean; year_name: string; month_name: string };
}
interface KundliAdvanced {
  nakshatra_details: {
    nakshatra: { id: number; name: string; pada: number; lord: Named };
    chandra_rasi: Rasi;
    soorya_rasi: Rasi;
    zodiac?: { id: number; name: string };
    additional_info?: Record<string, string>;
  };
  mangal_dosha?: { has_dosha: boolean; description: string; has_exception?: boolean; type?: string; exceptions?: string[]; remedies?: string[] };
  yoga_details?: { name: string; description: string; yoga_list?: { name: string; has_yoga: boolean; description: string }[] }[];
  dasha_periods?: { id: number; name: string; start: string; end: string; antardasha?: { id: number; name: string; start: string; end: string }[] }[];
  dasha_balance?: { lord: Named; duration: string; description: string };
}
interface MatchInfo {
  nakshatra: { name: string };
  rasi: { name: string };
}
interface MatchMangal {
  has_dosha: boolean;
  has_exception?: boolean;
  dosha_type?: string;
  description: string;
}
interface KundliMatchingAdvanced {
  girl_info: MatchInfo;
  boy_info: MatchInfo;
  message: { type: string; description: string };
  guna_milan: {
    total_points: number;
    maximum_points: number;
    guna?: { id: number; name: string; girl_koot: string; boy_koot: string; maximum_points: number; obtained_points: number; description: string }[];
  };
  girl_mangal_dosha_details?: MatchMangal;
  boy_mangal_dosha_details?: MatchMangal;
  exceptions?: string[];
}
interface DailyAdvanced {
  daily_predictions: {
    sign: { id: number; name: string };
    predictions: { type: string; prediction: string }[];
  }[];
}

/**
 * Prokerala Astrology API v2 (https://api.prokerala.com).
 *
 * OAuth client credentials; the token lasts an hour and is reused until a
 * minute before expiry, or refreshed once on a 401.
 */
export class ProkeralaProvider implements AstrologyProvider {
  readonly source = 'prokerala' as const;
  private readonly logger = new Logger(ProkeralaProvider.name);
  private token: { value: string; expiresAt: number } | null = null;
  private tokenRequest: Promise<string> | null = null;

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  /* ----------------------------- Panchang ----------------------------- */

  async panchang(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangDay> {
    const datetime = localToIso(date, '12:00', place.tz);
    const where = { coordinates: coords(place), datetime, ayanamsa: AYANAMSA };

    const [p, planets, ritu, amanta, purnimanta, vikram, shaka] = await Promise.all([
      this.get<PanchangAdvanced>('/v2/astrology/panchang/advanced', { ...where, la: lang }),
      // Sun and Moon only, for their signs and the ayana.
      this.optional(this.get<{ planet_position: PlanetPosition[] }>('/v2/astrology/planet-position', { ...where, planets: '0,1', la: lang })),
      this.optional(this.get<{ vedic_ritu: { name: string; vedic_name?: string } }>('/v2/astrology/ritu', { ...where, la: lang })),
      this.optional(this.calendar(date, 'amanta')),
      this.optional(this.calendar(date, 'purnimanta')),
      this.optional(this.calendar(date, 'vikram-samvat')),
      this.optional(this.calendar(date, 'shaka-samvat')),
    ]);

    const span = (list: Timed[]) => atSunrise(list, p.sunrise);
    const tithi = atSunrise(p.tithi, p.sunrise) as TithiTiming | undefined;
    const sun = planets?.planet_position.find((x) => x.id === 0);
    const moon = planets?.planet_position.find((x) => x.id === 1);
    const auspicious = groups(p.auspicious_period);
    const inauspicious = groups(p.inauspicious_period);
    const find = (list: MuhuratGroup[], re: RegExp) => list.find((g) => re.test(g.name))?.windows[0] ?? null;

    return {
      date,
      place,
      lang,
      source: this.source,
      vaara: p.vaara,
      tithi: { name: tithi?.name ?? '', paksha: tithi?.paksha ?? '', endsAt: tithi?.end ?? null },
      nakshatra: toSpan(span(p.nakshatra)),
      yoga: toSpan(span(p.yoga)),
      karana: toSpan(span(p.karana)),
      sunrise: p.sunrise ?? null,
      sunset: p.sunset ?? null,
      moonrise: p.moonrise ?? null,
      moonset: p.moonset ?? null,
      abhijitMuhurat: find(auspicious, MUHURAT_MATCH.abhijit),
      rahuKaal: find(inauspicious, MUHURAT_MATCH.rahu),
      gulikaKaal: find(inauspicious, MUHURAT_MATCH.gulika),
      yamagandaKaal: find(inauspicious, MUHURAT_MATCH.yamaganda),
      auspicious,
      inauspicious,
      monthAmanta: amanta ? lunarMonthName(amanta.month_name, Boolean(amanta.leap), lang) : null,
      monthPurnimanta: purnimanta ? lunarMonthName(purnimanta.month_name, Boolean(purnimanta.leap), lang) : null,
      vikramSamvat: vikram ? { year: vikram.year, name: vikram.year_name } : null,
      shakaSamvat: shaka ? { year: shaka.year, name: shaka.year_name } : null,
      sunSign: sun?.rasi.name ?? null,
      moonSign: moon?.rasi.name ?? null,
      ritu: ritu?.vedic_ritu?.name ?? null,
      ayana: sun ? ayanaFor(sun.longitude, lang) : null,
      dishaShool: dishaShool(weekdayOf(date), lang),
    };
  }

  async panchangLite(date: string, place: GeoPlace, lang: AstroLang): Promise<PanchangLite> {
    // The basic panchang is cheaper than /advanced and has all the month view needs.
    const p = await this.get<PanchangAdvanced>('/v2/astrology/panchang', {
      coordinates: coords(place),
      datetime: localToIso(date, '12:00', place.tz),
      ayanamsa: AYANAMSA,
      la: lang,
    });
    const tithi = atSunrise(p.tithi, p.sunrise) as TithiTiming | undefined;
    return {
      date,
      tithi: { name: tithi?.name ?? '', paksha: tithi?.paksha ?? '', endsAt: tithi?.end ?? null },
      nakshatra: toSpan(atSunrise(p.nakshatra, p.sunrise)),
      sunrise: p.sunrise ?? null,
      sunset: p.sunset ?? null,
    };
  }

  private async calendar(date: string, calendar: string) {
    // Only English is offered for these calendars; names are translated locally.
    const res = await this.get<CalendarDate>('/v2/calendar', { date, calendar, la: 'en' });
    return res.calendar_date;
  }

  /* ------------------------------ Kundli ------------------------------ */

  async kundli(birth: BirthInput, lang: AstroLang): Promise<Kundli> {
    const where = { coordinates: coords(birth), datetime: localToIso(birth.date, birth.time, birth.tz), ayanamsa: AYANAMSA };
    const [k, positions, kaalSarp, sadeSati] = await Promise.all([
      this.get<KundliAdvanced>('/v2/astrology/kundli/advanced', { ...where, la: lang }),
      this.get<{ planet_position: PlanetPosition[] }>('/v2/astrology/planet-position', { ...where, la: lang }),
      this.optional(this.get<{ has_dosha: boolean; dosha_type?: string; type?: string; description: string }>('/v2/astrology/kaal-sarp-dosha', { ...where, la: lang })),
      // Sade Sati has no language parameter.
      this.optional(this.get<{ is_in_sade_sati: boolean; transit_phase: string; description: string }>('/v2/astrology/sade-sati', where)),
    ]);

    const asc = positions.planet_position.find((x) => x.id === 100);
    const planets: PlanetPlacement[] = positions.planet_position
      .filter((x) => x.id !== 100)
      .map((x) => {
        const nak = nakshatraAt(x.longitude, lang);
        return {
          id: x.id,
          name: x.name,
          sign: x.rasi?.name ?? '',
          signLord: x.rasi?.lord?.name ?? null,
          degree: round2(x.degree),
          longitude: round2(x.longitude),
          // Whole-sign houses from the ascendant. Rasi ids are 0-based from Mesha;
          // the longitude gives the same sign if an id is ever missing.
          house: asc ? ((signIndex(x) - signIndex(asc) + 12) % 12) + 1 : null,
          nakshatra: nak.name,
          nakshatraPada: nak.pada,
          retrograde: Boolean(x.is_retrograde),
        };
      });

    const nd = k.nakshatra_details;
    const info = nd.additional_info;
    const md = k.mangal_dosha;
    return {
      birth,
      lang,
      source: this.source,
      ascendant: asc ? { sign: asc.rasi.name, degree: round2(asc.degree) } : null,
      moonSign: nd.chandra_rasi?.name ?? '',
      sunSign: nd.soorya_rasi?.name ?? '',
      zodiac: nd.zodiac?.name ?? null,
      nakshatra: { name: nd.nakshatra.name, pada: nd.nakshatra.pada, lord: nd.nakshatra.lord?.name ?? '' },
      nakshatraProfile: info
        ? {
            deity: info.deity ?? '',
            ganam: info.ganam ?? '',
            symbol: info.symbol ?? '',
            animalSign: info.animal_sign ?? '',
            nadi: info.nadi ?? '',
            color: info.color ?? '',
            bestDirection: info.best_direction ?? '',
            syllables: info.syllables ?? '',
            birthStone: info.birth_stone ?? '',
            gender: info.gender ?? '',
            planet: info.planet ?? '',
            enemyYoni: info.enemy_yoni ?? '',
          }
        : null,
      planets,
      dashaBalance: k.dasha_balance
        ? { planet: k.dasha_balance.lord?.name ?? '', duration: k.dasha_balance.duration, description: k.dasha_balance.description }
        : null,
      dashas: (k.dasha_periods ?? []).map((d) => ({
        planet: d.name,
        start: d.start,
        end: d.end,
        antardashas: (d.antardasha ?? []).map((a) => ({ planet: a.name, start: a.start, end: a.end })),
      })),
      mangalDosha: md
        ? dosha(md.has_dosha, md.type ?? '', md.description, md.exceptions, md.remedies)
        : null,
      kaalSarpDosha: kaalSarp
        ? dosha(kaalSarp.has_dosha, kaalSarp.dosha_type ?? kaalSarp.type ?? '', kaalSarp.description)
        : null,
      sadeSati: sadeSati
        ? { ...dosha(sadeSati.is_in_sade_sati, '', sadeSati.description), phase: sadeSati.transit_phase ?? '' }
        : null,
      yogas: (k.yoga_details ?? []).map((g) => ({
        name: g.name,
        description: g.description,
        yogas: (g.yoga_list ?? []).map((y) => ({ name: y.name, present: y.has_yoga, description: y.description })),
      })),
    };
  }

  async chartSvg(birth: BirthInput, chartType: ChartType, style: ChartStyle, lang: AstroLang): Promise<string> {
    return this.get<string>(
      '/v2/astrology/chart',
      {
        coordinates: coords(birth),
        datetime: localToIso(birth.date, birth.time, birth.tz),
        ayanamsa: AYANAMSA,
        chart_type: chartType,
        chart_style: style === 'south' ? 'south-indian' : 'north-indian',
        format: 'svg',
        la: lang,
      },
      'text',
    );
  }

  /* ----------------------------- Matching ----------------------------- */

  async match(girl: BirthInput, boy: BirthInput, lang: AstroLang): Promise<KundliMatch> {
    const m = await this.get<KundliMatchingAdvanced>('/v2/astrology/kundli-matching/advanced', {
      ayanamsa: AYANAMSA,
      girl_coordinates: coords(girl),
      girl_dob: localToIso(girl.date, girl.time, girl.tz),
      boy_coordinates: coords(boy),
      boy_dob: localToIso(boy.date, boy.time, boy.tz),
      la: lang,
    });
    const person = (info: MatchInfo, mangal?: MatchMangal) => ({
      nakshatra: info?.nakshatra?.name ?? '',
      rasi: info?.rasi?.name ?? '',
      mangalDosha: mangal ? { present: mangal.has_dosha, type: mangal.dosha_type ?? '', description: mangal.description } : null,
    });
    return {
      lang,
      source: this.source,
      total: m.guna_milan.total_points,
      max: m.guna_milan.maximum_points,
      kootas: (m.guna_milan.guna ?? []).map((g) => ({
        name: g.name,
        girl: g.girl_koot,
        boy: g.boy_koot,
        obtained: g.obtained_points,
        max: g.maximum_points,
        description: g.description,
      })),
      girl: person(m.girl_info, m.girl_mangal_dosha_details),
      boy: person(m.boy_info, m.boy_mangal_dosha_details),
      verdict: { type: m.message?.type ?? '', description: m.message?.description ?? '' },
      exceptions: m.exceptions ?? [],
    };
  }

  /* ----------------------------- Rashifal ----------------------------- */

  async dailyRashifal(date: string, lang: AstroLang): Promise<RashifalDay> {
    // One call answers all twelve signs. The endpoint has no language
    // parameter: the text is always English.
    const res = await this.get<DailyAdvanced>('/v2/horoscope/daily/advanced', {
      datetime: localToIso(date, '06:00', 'Asia/Kolkata'),
      sign: 'all',
      type: 'all',
    });
    const bySign = new Map<RashiSlug, { type: string; text: string }[]>();
    for (const d of res.daily_predictions ?? []) {
      const slug = RASHIS.find((r) => r.en.toLowerCase() === d.sign?.name?.toLowerCase())?.slug;
      if (!slug) continue;
      bySign.set(slug, (d.predictions ?? []).map((p) => ({ type: p.type, text: p.prediction })));
    }
    return {
      date,
      lang,
      textLang: 'en',
      source: this.source,
      signs: RASHIS.filter((r) => bySign.has(r.slug)).map((r) => ({
        sign: r.slug,
        date,
        predictions: bySign.get(r.slug) ?? [],
      })),
    };
  }

  /* ------------------------------ HTTP ------------------------------ */

  /** A failure here leaves that field empty instead of failing the page. */
  private async optional<T>(request: Promise<T>): Promise<T | null> {
    try {
      return await request;
    } catch (e) {
      this.logger.warn(`Optional Prokerala call failed: ${(e as Error).message}`);
      return null;
    }
  }

  private async get<T>(path: string, params: Record<string, string>, as: 'json' | 'text' = 'json', retried = false): Promise<T> {
    const token = await this.accessToken();
    const url = `${BASE_URL}${path}?${new URLSearchParams(params).toString()}`;
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: as === 'text' ? 'image/svg+xml' : 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      this.logger.error(`Prokerala ${path} unreachable: ${(e as Error).message}`);
      throw new BadGatewayException('The astrology service is not responding. Please try again shortly.');
    }

    if (res.status === 401 && !retried) {
      this.token = null;
      return this.get<T>(path, params, as, true);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      // Log the provider's own message (it carries a request id); never show it.
      this.logger.error(`Prokerala ${path} failed (HTTP ${res.status}): ${body.slice(0, 500)}`);
      if (res.status === 429 || res.status === 403) {
        throw new ServiceUnavailableException('The astrology service is busy. Please try again in a minute.');
      }
      throw new BadGatewayException('The astrology service could not answer that. Please try again shortly.');
    }

    const credits = res.headers.get('x-api-credits');
    if (credits) this.logger.debug(`Prokerala ${path} used ${credits} credits`);
    if (as === 'text') return (await res.text()) as T;
    const json = (await res.json()) as { status?: string; data?: T };
    return (json.data ?? json) as T;
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    // Concurrent callers share one token request.
    this.tokenRequest ??= this.fetchToken().finally(() => {
      this.tokenRequest = null;
    });
    return this.tokenRequest;
  }

  private async fetchToken(): Promise<string> {
    const res = await fetch(`${BASE_URL}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((e: Error) => {
      this.logger.error(`Prokerala token request unreachable: ${e.message}`);
      throw new BadGatewayException('The astrology service is not responding. Please try again shortly.');
    });
    if (!res.ok) {
      this.logger.error(`Prokerala token request failed (HTTP ${res.status}); check PROKERALA_CLIENT_ID/SECRET`);
      throw new BadGatewayException('The astrology service is not available right now.');
    }
    const body = (await res.json()) as { access_token: string; expires_in?: number };
    const lifetime = (body.expires_in ?? 3600) * 1000;
    this.token = { value: body.access_token, expiresAt: Date.now() + lifetime - 60_000 };
    return body.access_token;
  }
}

/* ------------------------------ mapping ------------------------------ */

const coords = (p: { lat: number; lng: number }) => `${p.lat},${p.lng}`;
const signIndex = (x: PlanetPosition) =>
  Number.isInteger(x.rasi?.id) ? x.rasi.id : Math.floor((((x.longitude % 360) + 360) % 360) / 30);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The element in force at sunrise: the one whose span contains it. */
function atSunrise<T extends Timed>(list: T[] | undefined, sunrise: string): T | undefined {
  if (!list?.length) return undefined;
  const t = new Date(sunrise).getTime();
  return list.find((x) => new Date(x.start).getTime() <= t && t < new Date(x.end).getTime()) ?? list[0];
}

function toSpan(x: Timed | undefined): PanchangSpan {
  return { name: x?.name ?? '', endsAt: x?.end ?? null };
}

function groups(list: PanchangAdvanced['auspicious_period']): MuhuratGroup[] {
  return (list ?? []).map((g) => ({
    name: g.name,
    windows: (g.period ?? []).map((w): TimeWindow => ({ start: w.start, end: w.end })),
  }));
}

function dosha(present: boolean, type: string, description: string, exceptions?: string[], remedies?: string[]): DoshaResult {
  return { present: Boolean(present), type, description: description ?? '', exceptions: exceptions ?? [], remedies: remedies ?? [] };
}
