import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  addDays,
  daysInMonth,
  defaultPlace,
  findPlace,
  FestivalKind,
  todayIn,
  type AstroLang,
  type BirthInput,
  type ChartStyle,
  type ChartType,
  type FestivalSummary,
  type GeoPlace,
  type Kundli,
  type KundliChart,
  type KundliMatch,
  type PanchangDay,
  type PanchangMonth,
  type PanchangMonthDay,
  type PanchangMonthQuery,
  type PanchangQuery,
  type RashifalDay,
} from '@poozari/shared';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ASTROLOGY_PROVIDER, type AstrologyProvider, type PanchangLite } from './astrology.provider';
import { sanitizeSvg } from './svg-sanitize';

const IST = 'Asia/Kolkata';
/** How far either side of today the panchang answers. */
const PANCHANG_RANGE_DAYS = 366;
/** How far either side of today a horoscope can be asked for. */
const RASHIFAL_RANGE_DAYS = 7;
/** Provider calls in flight at once while filling a month. */
const MONTH_CONCURRENCY = 4;

@Injectable()
export class AstrologyService {
  private readonly logger = new Logger(AstrologyService.name);
  /** Identical questions asked at the same moment share one provider call. */
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ASTROLOGY_PROVIDER) private readonly provider: AstrologyProvider,
  ) {}

  /* ----------------------------- Panchang ----------------------------- */

  async panchang(query: PanchangQuery): Promise<PanchangDay> {
    const place = resolvePlace(query);
    const date = query.date ?? todayIn(place.tz);
    assertWithin(date, todayIn(place.tz), PANCHANG_RANGE_DAYS, 'Panchang is available for a year either side of today');
    return this.cached('panchang', { date, ...placeKey(place), lang: query.lang }, async () =>
      this.provider.panchang(date, place, query.lang),
    ).then((day) => ({ ...day, place }));
  }

  async panchangMonth(query: PanchangMonthQuery): Promise<PanchangMonth> {
    const place = resolvePlace(query);
    const first = `${query.year}-${String(query.month).padStart(2, '0')}-01`;
    const count = daysInMonth(query.year, query.month);
    const last = addDays(first, count - 1);
    const today = todayIn(place.tz);
    assertWithin(first, today, PANCHANG_RANGE_DAYS + 31, 'Panchang is available for a year either side of today');

    const dates = Array.from({ length: count }, (_, i) => addDays(first, i));
    const lite = await mapLimit(dates, MONTH_CONCURRENCY, (date) =>
      this.cached<PanchangLite>('panchang-lite', { date, ...placeKey(place), lang: query.lang }, () =>
        this.provider.panchangLite(date, place, query.lang),
      ),
    );
    const festivals = await this.festivalsBetween(first, last);

    const days: PanchangMonthDay[] = lite.map((d) => ({
      ...d,
      observances: observancesFor(d.tithi.name),
      festivals: festivals.filter((f) => f.date && f.date <= d.date && (f.dateEnd ?? f.date) >= d.date),
    }));
    return { year: query.year, month: query.month, place, lang: query.lang, source: this.provider.source, days };
  }

  /* ------------------------------ Kundli ------------------------------ */

  async kundli(birth: BirthInput, lang: AstroLang): Promise<Kundli> {
    // Cached by the chart's inputs only: names never reach the cache, and two
    // people born at the same time and place share one provider call.
    const result = await this.cached<Omit<Kundli, 'birth'>>('kundli', { ...birthKey(birth), lang }, async () => {
      const { birth: _omit, ...rest } = await this.provider.kundli(birth, lang);
      return rest;
    });
    return { ...result, birth };
  }

  async chart(birth: BirthInput, chartType: ChartType, style: ChartStyle, lang: AstroLang): Promise<KundliChart> {
    const svg = await this.cached<string>('chart', { ...birthKey(birth), chartType, style, lang }, async () => {
      const raw = await this.provider.chartSvg(birth, chartType, style, lang);
      try {
        return sanitizeSvg(raw);
      } catch {
        this.logger.error('Provider returned a chart that is not SVG');
        throw new BadRequestException('Could not draw this chart. Please try again.');
      }
    });
    return { chartType, style, svg, source: this.provider.source };
  }

  async match(girl: BirthInput, boy: BirthInput, lang: AstroLang): Promise<KundliMatch> {
    return this.cached('match', { girl: birthKey(girl), boy: birthKey(boy), lang }, () =>
      this.provider.match(girl, boy, lang),
    );
  }

  /* ----------------------------- Rashifal ----------------------------- */

  async rashifal(dateInput: string | undefined, lang: AstroLang): Promise<RashifalDay> {
    const today = todayIn(IST);
    const date = dateInput ?? today;
    assertWithin(date, today, RASHIFAL_RANGE_DAYS, 'Rashifal is available for a week either side of today');
    // A horoscope written for a date doesn't change, so it is kept like a panchang.
    return this.cached('rashifal', { date, lang }, () => this.provider.dailyRashifal(date, lang));
  }

  /* ----------------------------- Festivals ---------------------------- */

  private async festivalsBetween(from: string, to: string): Promise<FestivalSummary[]> {
    const rows = await this.prisma.festival.findMany({
      where: {
        date: { not: null, lte: new Date(`${to}T00:00:00Z`) },
        OR: [{ dateEnd: { gte: new Date(`${from}T00:00:00Z`) } }, { dateEnd: null, date: { gte: new Date(`${from}T00:00:00Z`) } }],
      },
      orderBy: { date: 'asc' },
    });
    return rows.map((f) => ({
      id: f.id,
      name: f.name,
      nameHi: f.nameHi,
      slug: f.slug,
      kind: f.kind,
      date: f.date ? f.date.toISOString().slice(0, 10) : null,
      dateEnd: f.dateEnd ? f.dateEnd.toISOString().slice(0, 10) : null,
    }));
  }

  /* ------------------------------ Cache ------------------------------ */

  /**
   * Returns the stored answer for `input`, or asks `compute` and stores it.
   *
   * The key includes the provider, so sample data from the mock is never
   * served once real credentials are configured.
   */
  private async cached<T>(kind: string, input: unknown, compute: () => Promise<T>, expiresAt: Date | null = null): Promise<T> {
    const key = createHash('sha256')
      .update(JSON.stringify([this.provider.source, input]))
      .digest('hex');

    const hit = await this.prisma.astrologyCache.findUnique({ where: { kind_key: { kind, key } } });
    if (hit && (!hit.expiresAt || hit.expiresAt > new Date())) return hit.payload as T;

    const flightKey = `${kind}:${key}`;
    const existing = this.inflight.get(flightKey);
    if (existing) return existing as Promise<T>;

    const run = (async () => {
      const value = await compute();
      try {
        await this.prisma.astrologyCache.upsert({
          where: { kind_key: { kind, key } },
          create: { kind, key, payload: value as Prisma.InputJsonValue, expiresAt },
          update: { payload: value as Prisma.InputJsonValue, fetchedAt: new Date(), expiresAt },
        });
      } catch (e) {
        // A failed write only costs a repeat call later; the answer is still good.
        this.logger.warn(`Could not cache ${kind}: ${(e as Error).message}`);
      }
      return value;
    })().finally(() => this.inflight.delete(flightKey));
    this.inflight.set(flightKey, run);
    return run;
  }
}

/* ------------------------------ helpers ------------------------------ */

function resolvePlace(q: { place?: string; lat?: number; lng?: number; tz?: string }): GeoPlace {
  if (q.place) {
    const p = findPlace(q.place);
    if (!p) throw new BadRequestException('Unknown place');
    return { name: p.name, lat: p.lat, lng: p.lng, tz: p.tz };
  }
  if (q.lat !== undefined && q.lng !== undefined && q.tz) {
    return { name: `${q.lat.toFixed(2)}, ${q.lng.toFixed(2)}`, lat: round(q.lat), lng: round(q.lng), tz: q.tz };
  }
  const p = defaultPlace();
  return { name: p.name, lat: p.lat, lng: p.lng, tz: p.tz };
}

/** Coordinates rounded to ~1 km, so nearby requests share a cache entry. */
const round = (n: number) => Math.round(n * 100) / 100;

const placeKey = (p: GeoPlace) => ({ lat: round(p.lat), lng: round(p.lng), tz: p.tz });

const birthKey = (b: BirthInput) => ({ date: b.date, time: b.time, lat: round(b.lat), lng: round(b.lng), tz: b.tz });

function assertWithin(date: string, today: string, days: number, message: string) {
  if (date < addDays(today, -days) || date > addDays(today, days)) {
    throw new BadRequestException(message);
  }
}

/** Observances that follow from the sunrise tithi, in either language. */
function observancesFor(tithi: string): FestivalKind[] {
  if (/ekadashi|ekadasi|एकादशी/i.test(tithi)) return [FestivalKind.EKADASHI];
  if (/purnima|pournami|पूर्णिमा/i.test(tithi)) return [FestivalKind.PURNIMA];
  if (/amavasya|amavasai|अमावस्या/i.test(tithi)) return [FestivalKind.AMAVASYA];
  return [];
}

/** Like Promise.all over `items`, but at most `limit` running at once. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}
