import { z } from 'zod';
import { ChadhavaStatus, PaymentStatus } from './enums';
import { emailSchema, phoneSchema } from './validation';

/*
 * Chadhava: offerings made at a temple in a devotee's name. A customer picks
 * an event, chooses items and quantities, gives their sankalp details and
 * pays; the admin uploads a video of the offering afterwards.
 */

/* ----------------------------- Types ----------------------------- */

export interface ChadhavaItem {
  id: string;
  eventId: string;
  name: string;
  nameHi: string;
  description: string;
  imageUrl: string | null;
  priceInr: number;
  maxQuantity: number;
  archived: boolean;
  sortOrder: number;
}

export interface ChadhavaEvent {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  description: string;
  descriptionHi: string;
  /** Gallery, cover first. */
  images: string[];
  templeId: string | null;
  temple: { id: string; name: string; slug: string; cityName: string | null } | null;
  /** Free text, e.g. "Every Saturday". */
  scheduleLabel: string;
  scheduleLabelHi: string;
  eventDate: string | null;
  bookingClosesAt: string | null;
  /** True once bookingClosesAt has passed: shown, but not bookable. */
  bookingClosed: boolean;
  benefits: string[];
  isActive: boolean;
  sortOrder: number;
  /** The cheapest available item, for "from ₹X" on cards. Null with no items. */
  fromPriceInr: number | null;
  /** Public endpoints include only items that are not archived. */
  items: ChadhavaItem[];
}

export interface ChadhavaOrderItem {
  id: string;
  itemId: string | null;
  name: string;
  nameHi: string;
  priceInr: number;
  quantity: number;
}

export interface ChadhavaOrder {
  id: string;
  reference: string;
  customerId: string;
  eventId: string;
  event: {
    id: string;
    slug: string;
    title: string;
    titleHi: string;
    imageUrl: string | null;
    templeName: string | null;
    scheduleLabel: string;
    scheduleLabelHi: string;
  };
  status: ChadhavaStatus;
  paymentStatus: PaymentStatus;
  devoteeName: string;
  gotra: string;
  sankalp: string;
  contactPhone: string;
  contactEmail: string | null;
  amountInr: number;
  items: ChadhavaOrderItem[];
  videoUrl: string | null;
  thumbnailUrl: string | null;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Totals shown above the admin orders table. */
export interface ChadhavaOrdersSummary {
  paidOrders: number;
  awaitingVideo: number;
  revenueInr: number;
}

export const CHADHAVA_STATUS_LABELS: Record<ChadhavaStatus, string> = {
  [ChadhavaStatus.PENDING_PAYMENT]: 'Awaiting payment',
  [ChadhavaStatus.CONFIRMED]: 'Confirmed — offering scheduled',
  [ChadhavaStatus.COMPLETED]: 'Offered — video ready',
  [ChadhavaStatus.CANCELLED]: 'Cancelled',
};

/** Human-friendly chadhava order reference, e.g. "CHD-3F9K2A". */
export function makeChadhavaReference(seed?: string): string {
  const base = (seed ?? Math.random().toString(36).slice(2))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return `CHD-${base.slice(0, 6).padEnd(6, '0')}`;
}

/* ----------------------------- Validation ----------------------------- */

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens');

/** An absolute URL or a path on this site (uploads are served at /uploads/…). */
const mediaUrl = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => value.startsWith('/') || z.string().url().safeParse(value).success,
    'Enter a valid URL or local path',
  );

export const chadhavaEventSchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(2).max(160),
  titleHi: z.string().trim().max(160).optional().default(''),
  summary: z.string().trim().max(400).optional().default(''),
  summaryHi: z.string().trim().max(400).optional().default(''),
  description: z.string().trim().max(8000).optional().default(''),
  descriptionHi: z.string().trim().max(8000).optional().default(''),
  images: z.array(mediaUrl).max(10, 'Up to 10 images').optional().default([]),
  templeId: z.string().cuid().nullable().optional(),
  scheduleLabel: z.string().trim().max(120).optional().default(''),
  scheduleLabelHi: z.string().trim().max(120).optional().default(''),
  eventDate: z.coerce.date().nullable().optional(),
  bookingClosesAt: z.coerce.date().nullable().optional(),
  benefits: z.array(z.string().trim().min(1).max(200)).max(12).optional().default([]),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).optional().default(0),
});
export type ChadhavaEventInput = z.infer<typeof chadhavaEventSchema>;

/**
 * A plain partial, without the create schema's defaults: a PATCH that omits
 * `images` must leave the gallery alone, not reset it to [].
 */
export const updateChadhavaEventSchema = z.object({
  slug: slugSchema.optional(),
  title: z.string().trim().min(2).max(160).optional(),
  titleHi: z.string().trim().max(160).optional(),
  summary: z.string().trim().max(400).optional(),
  summaryHi: z.string().trim().max(400).optional(),
  description: z.string().trim().max(8000).optional(),
  descriptionHi: z.string().trim().max(8000).optional(),
  images: z.array(mediaUrl).max(10, 'Up to 10 images').optional(),
  templeId: z.string().cuid().nullable().optional(),
  scheduleLabel: z.string().trim().max(120).optional(),
  scheduleLabelHi: z.string().trim().max(120).optional(),
  eventDate: z.coerce.date().nullable().optional(),
  bookingClosesAt: z.coerce.date().nullable().optional(),
  benefits: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
export type UpdateChadhavaEventInput = z.infer<typeof updateChadhavaEventSchema>;

export const chadhavaItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameHi: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
  imageUrl: z.union([z.literal(''), mediaUrl]).nullable().optional(),
  priceInr: z.number().int().positive('Price must be greater than 0'),
  maxQuantity: z.number().int().min(1).max(108).optional().default(10),
  archived: z.boolean().optional().default(false),
  sortOrder: z.number().int().min(0).optional().default(0),
});
export type ChadhavaItemInput = z.infer<typeof chadhavaItemSchema>;

export const updateChadhavaItemSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  nameHi: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.union([z.literal(''), mediaUrl]).nullable().optional(),
  priceInr: z.number().int().positive('Price must be greater than 0').optional(),
  maxQuantity: z.number().int().min(1).max(108).optional(),
  archived: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
export type UpdateChadhavaItemInput = z.infer<typeof updateChadhavaItemSchema>;

export const createChadhavaOrderSchema = z
  .object({
    eventId: z.string().cuid(),
    /**
     * Ids and quantities only — never prices. The server looks each item up
     * and computes the total, so a client cannot choose what it pays.
     */
    items: z
      .array(
        z.object({
          itemId: z.string().cuid(),
          quantity: z.number().int().min(1).max(108),
        }),
      )
      .min(1, 'Choose at least one offering')
      .max(30),
    // Sankalp
    devoteeName: z.string().trim().min(2).max(120),
    gotra: z.string().trim().max(120).optional().default(''),
    sankalp: z.string().trim().max(500).optional().default(''),
    contactPhone: phoneSchema,
    contactEmail: emailSchema.optional(),
  })
  .refine((v) => new Set(v.items.map((i) => i.itemId)).size === v.items.length, {
    message: 'Each offering can appear only once; change its quantity instead',
    path: ['items'],
  });
export type CreateChadhavaOrderInput = z.infer<typeof createChadhavaOrderSchema>;

export const adminChadhavaOrdersQuerySchema = z.object({
  status: z.nativeEnum(ChadhavaStatus).optional(),
  eventId: z.string().cuid().optional(),
});
