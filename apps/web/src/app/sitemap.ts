import type { MetadataRoute } from 'next';
import { RASHI_SLUGS } from '@poozari/shared';
import { locales, routing } from '@/i18n/routing';
import { getBlogPosts, getChadhavaEvents, getProducts, getPujas } from '@/lib/server-api';

/** Public origin of the site; override per environment with NEXT_PUBLIC_SITE_URL. */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://poozari.com').replace(/\/$/, '');

/** Rebuilt hourly so new pujas, products and posts show up without a deploy. */
export const revalidate = 3600;

/** Public pages only: account, admin, pandit, login and checkout stay out. */
const STATIC_PATHS = [
  '',
  '/puja',
  '/digital-puja',
  '/teerth-puja',
  '/chadhava',
  '/products',
  '/live-darshan',
  '/temples',
  '/deity',
  '/festival',
  '/benefit',
  '/blog',
  '/astrology',
  '/festivals',
  '/kundli',
  '/kundli-matching',
  '/panchang',
  '/rashifal',
  '/about',
  '/how-it-works',
  '/faq',
  '/contact',
  '/enquiry',
  '/become-a-pujari',
  '/privacy-policy',
  '/terms-and-conditions',
  '/cancellation-and-refund',
  '/shipping-policy',
  '/delete-account',
];

/** English keeps the bare URL; other languages are prefixed (localePrefix: 'as-needed'). */
function url(locale: string, path: string): string {
  const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
  return `${SITE_URL}${prefix}${path}`;
}

function entry(path: string, lastModified?: string | Date): MetadataRoute.Sitemap[number] {
  return {
    url: url(routing.defaultLocale, path),
    lastModified: lastModified ? new Date(lastModified) : undefined,
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, url(l, path)])),
    },
  };
}

/** A failed API call drops that section rather than breaking the whole sitemap. */
async function safe<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}

type Sluggish = { slug: string; updatedAt?: string };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pujas, products, chadhava, posts] = await Promise.all([
    safe<Sluggish>(() => getPujas()),
    safe<Sluggish>(() => getProducts()),
    safe<Sluggish>(() => getChadhavaEvents()),
    safe<Sluggish>(() => getBlogPosts()),
  ]);

  return [
    ...STATIC_PATHS.map((p) => entry(p)),
    ...RASHI_SLUGS.map((s) => entry(`/rashifal/${s}`)),
    ...pujas.map((p) => entry(`/puja/${p.slug}`, p.updatedAt)),
    ...products.map((p) => entry(`/products/${p.slug}`, p.updatedAt)),
    ...chadhava.map((c) => entry(`/chadhava/${c.slug}`, c.updatedAt)),
    ...posts.map((b) => entry(`/blog/${b.slug}`, b.updatedAt)),
  ];
}
