import { z } from 'zod';
import { CHART_STYLES, CHART_TYPES, RASHI_SLUGS } from './astrology-types';
import { HH_MM, isRealDate, isValidTimeZone } from './astro-time';
import { findPlace } from './places';

const langSchema = z.enum(['en', 'hi']).default('en');

const dateSchema = z.string().refine(isRealDate, 'Use a real date as YYYY-MM-DD');

/** Dates the tools answer for: far enough for planning, bounded for cost. */
export const ASTRO_DATE_MIN = '1900-01-01';
export const ASTRO_DATE_MAX = '2100-12-31';

const tzSchema = z.string().trim().min(1).max(64).refine(isValidTimeZone, 'Unknown time zone');

const coordinates = {
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  tz: tzSchema,
};

/**
 * Where a panchang is for: a known place by slug, or raw coordinates with
 * a time zone. Query strings arrive as text, hence the coercion.
 */
export const panchangQuerySchema = z
  .object({
    date: dateSchema.optional(),
    place: z.string().trim().max(60).optional(),
    lat: coordinates.lat.optional(),
    lng: coordinates.lng.optional(),
    tz: tzSchema.optional(),
    lang: langSchema,
  })
  .refine((q) => (q.place ? Boolean(findPlace(q.place)) : true), {
    message: 'Unknown place',
    path: ['place'],
  })
  .refine((q) => q.place || (q.lat === undefined && q.lng === undefined && q.tz === undefined) || (q.lat !== undefined && q.lng !== undefined && q.tz), {
    message: 'Send lat, lng and tz together',
    path: ['lat'],
  });
export type PanchangQuery = z.infer<typeof panchangQuerySchema>;

export const panchangMonthQuerySchema = z
  .object({
    year: z.coerce.number().int().min(1900).max(2100),
    month: z.coerce.number().int().min(1).max(12),
    place: z.string().trim().max(60).optional(),
    lat: coordinates.lat.optional(),
    lng: coordinates.lng.optional(),
    tz: tzSchema.optional(),
    lang: langSchema,
  })
  .refine((q) => (q.place ? Boolean(findPlace(q.place)) : true), {
    message: 'Unknown place',
    path: ['place'],
  })
  .refine((q) => q.place || (q.lat === undefined && q.lng === undefined && q.tz === undefined) || (q.lat !== undefined && q.lng !== undefined && q.tz), {
    message: 'Send lat, lng and tz together',
    path: ['lat'],
  });
export type PanchangMonthQuery = z.infer<typeof panchangMonthQuerySchema>;

export const birthInputSchema = z.object({
  name: z.string().trim().max(80).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).optional(),
  date: dateSchema.refine((d) => d >= ASTRO_DATE_MIN && d <= ASTRO_DATE_MAX, 'Birth date is out of range'),
  time: z.string().regex(HH_MM, 'Use 24-hour time as HH:mm'),
  placeName: z.string().trim().min(1, 'Choose a birth place').max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  tz: tzSchema,
});
export type BirthInputValues = z.infer<typeof birthInputSchema>;

export const kundliRequestSchema = z.object({
  birth: birthInputSchema,
  lang: langSchema,
});
export type KundliRequest = z.infer<typeof kundliRequestSchema>;

export const kundliChartRequestSchema = z.object({
  birth: birthInputSchema,
  chartType: z.enum(CHART_TYPES).default('lagna'),
  style: z.enum(CHART_STYLES).default('north'),
  lang: langSchema,
});
export type KundliChartRequest = z.infer<typeof kundliChartRequestSchema>;

export const matchRequestSchema = z.object({
  girl: birthInputSchema,
  boy: birthInputSchema,
  lang: langSchema,
});
export type MatchRequest = z.infer<typeof matchRequestSchema>;

export const rashifalQuerySchema = z.object({
  date: dateSchema.optional(),
  lang: langSchema,
});
export type RashifalQuery = z.infer<typeof rashifalQuerySchema>;

export const rashiSlugSchema = z.enum(RASHI_SLUGS as [string, ...string[]]);

export const festivalQuerySchema = z.object({
  from: dateSchema.optional(),
  to: dateSchema.optional(),
});
export type FestivalQuery = z.infer<typeof festivalQuerySchema>;

export const kundliProfileSchema = birthInputSchema.extend({
  label: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  isSelf: z.boolean().default(false),
});
export type KundliProfileInput = z.infer<typeof kundliProfileSchema>;

export const updateKundliProfileSchema = kundliProfileSchema.partial();
export type UpdateKundliProfileInput = z.infer<typeof updateKundliProfileSchema>;

/** `GET /astrology/places?q=…&limit=…`: the place picker's search box. */
export const placeSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(80),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
export type PlaceSearchQuery = z.infer<typeof placeSearchQuerySchema>;
