import { Injectable } from '@nestjs/common';
import {
  PLACES,
  placeMatchFromListed,
  placeSearchKey,
  searchPlaces,
  type PlaceMatch,
  type PlaceSearchQuery,
} from '@poozari/shared';
import { PrismaService } from '../prisma/prisma.service';

const DEVANAGARI = /[\u0900-\u097F]/;
/** How long "is the GeoName table loaded?" is remembered. */
const LOADED_TTL_MS = 5 * 60_000;

interface Row {
  id: number;
  name: string;
  nameHi: string;
  district: string;
  state: string;
  countryCode: string;
  country: string;
  lat: number;
  lng: number;
  tz: string;
}

/** Escape LIKE wildcards in user input. */
const likePrefix = (s: string) => `${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * The astrology place picker's search. Reads the GeoName table (every
 * inhabited place in India, towns of 1,000+ elsewhere); until that table is
 * loaded, it searches the built-in list of major cities instead.
 *
 * "Rampur, Bareilly" narrows by what follows the comma (district, state or
 * country), since many villages share a name.
 */
@Injectable()
export class PlacesService {
  private loaded: { value: boolean; at: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async search({ q, limit }: PlaceSearchQuery): Promise<PlaceMatch[]> {
    const [first, ...rest] = q.split(',').map((part) => part.trim()).filter(Boolean);
    if (!first) return [];
    const hindi = DEVANAGARI.test(first);
    const key = hindi ? first : placeSearchKey(first);
    // One letter matches too much to be useful; the built-in list answers it.
    if (key.length < 2 || !(await this.isLoaded())) {
      return searchPlaces(q, limit).map(placeMatchFromListed);
    }

    const within = rest.map(placeSearchKey).filter(Boolean);
    const filters = within
      .map(
        (_, i) =>
          `AND (lower(g."district") LIKE $${i + 4} OR lower(g."state") LIKE $${i + 4} OR lower(g."country") LIKE $${i + 4})`,
      )
      .join(' ');
    const params = [likePrefix(key), key, limit, ...within.map(likePrefix)];

    const rows = hindi
      ? // Any of a place's Hindi names may match; show the one that did, and
        // put places in India first (a Hindi query is almost always for one).
        await this.prisma.$queryRawUnsafe<Row[]>(
          `SELECT * FROM (
             SELECT DISTINCT ON (g."id") g."id", g."name", h."name" AS "nameHi", g."district", g."state",
                    g."countryCode", g."country", g."lat", g."lng", g."tz", g."population", (h."name" = $2) AS "exact"
               FROM "GeoNameHindi" h JOIN "GeoName" g ON g."id" = h."geoNameId"
              WHERE h."name" LIKE $1 ${filters}
              ORDER BY g."id", (h."name" = $2) DESC, length(h."name")
           ) m
           ORDER BY ("countryCode" = 'IN') DESC, "exact" DESC, "population" DESC, "name"
           LIMIT $3`,
          ...params,
        )
      : await this.prisma.$queryRawUnsafe<Row[]>(
          `SELECT g."id", g."name", g."nameHi", g."district", g."state", g."countryCode", g."country", g."lat", g."lng", g."tz"
             FROM "GeoName" g
            WHERE g."searchKey" LIKE $1 ${filters}
            ORDER BY (g."searchKey" = $2) DESC, g."population" DESC, length(g."searchKey"), g."name"
            LIMIT $3`,
          ...params,
        );
    const found = rows.map((row) => this.withListed(row, hindi));
    if (!hindi) return found;
    // GeoNames sometimes has only an old Hindi name (इलाहाबाद, not प्रयागराज);
    // the built-in cities fill that gap.
    const listed = searchPlaces(first, limit)
      .filter((p) => p.nameHi.startsWith(first) && !found.some((f) => f.slug === p.slug))
      .map(placeMatchFromListed);
    return [...listed, ...found].slice(0, limit);
  }

  /**
   * A result that is one of the built-in cities keeps that city's slug and
   * Hindi name, so the panchang can link to it the way it always has.
   */
  private withListed(row: Row, keepMatchedHindi = false): PlaceMatch {
    const listed = PLACES.find(
      (p) =>
        placeSearchKey(p.name) === placeSearchKey(row.name) &&
        Math.abs(p.lat - row.lat) < 0.2 &&
        Math.abs(p.lng - row.lng) < 0.2,
    );
    return {
      id: `gn:${row.id}`,
      slug: listed?.slug,
      name: row.name,
      // A Hindi search shows the name the reader typed toward.
      nameHi: (keepMatchedHindi && row.nameHi) || listed?.nameHi || row.nameHi,
      district: row.district,
      state: row.state,
      country: row.country,
      countryCode: row.countryCode,
      lat: row.lat,
      lng: row.lng,
      tz: row.tz,
    };
  }

  private async isLoaded(): Promise<boolean> {
    const now = Date.now();
    if (this.loaded && now - this.loaded.at < LOADED_TTL_MS) return this.loaded.value;
    const one = await this.prisma.geoName.findFirst({ select: { id: true } });
    this.loaded = { value: Boolean(one), at: now };
    return this.loaded.value;
  }
}
