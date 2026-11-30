import type {
  AstroLang,
  BlogPost,
  ChadhavaEvent,
  Festival,
  PanchangDay,
  PanchangMonth,
  RashifalDay,
  City,
  HomeSlide,
  LiveSession,
  NamedEntity,
  Product,
  Puja,
  Temple,
} from '@poozari/shared';

const API_URL = process.env.API_URL ?? 'http://localhost:4000/api';

/** Server-side fetch for public catalog data (used by server components). */
async function get<T>(path: string, revalidate = 60): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate } });
  if (!res.ok) {
    throw new Error(`API ${path} failed with ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function getPujas(params?: Record<string, string | undefined>): Promise<Puja[]> {
  const qs = params
    ? '?' +
      new URLSearchParams(
        Object.entries(params).filter(([, v]) => v) as [string, string][],
      ).toString()
    : '';
  return get<Puja[]>(`/pujas${qs}`);
}

export function getPuja(slug: string): Promise<Puja> {
  return get<Puja>(`/pujas/${slug}`);
}

export function getCities(): Promise<City[]> {
  return get<City[]>('/cities');
}

export function getTemples(): Promise<Temple[]> {
  return get<Temple[]>('/temples');
}

export function getDeities(): Promise<NamedEntity[]> {
  return get<NamedEntity[]>('/deities');
}

export function getFestivals(): Promise<NamedEntity[]> {
  return get<NamedEntity[]>('/festivals');
}

/* Astrology. Answers for a given day never change, so they cache for an hour. */

function query(params: Record<string, string | number | undefined>) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '') as [string, string | number][];
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}` : '';
}

export function getPanchang(params: { date?: string; place?: string; lat?: number; lng?: number; tz?: string; lang: AstroLang }): Promise<PanchangDay> {
  return get<PanchangDay>(`/astrology/panchang${query(params)}`, 3600);
}

export function getPanchangMonth(params: { year: number; month: number; place?: string; lat?: number; lng?: number; tz?: string; lang: AstroLang }): Promise<PanchangMonth> {
  return get<PanchangMonth>(`/astrology/panchang/month${query(params)}`, 3600);
}

export function getRashifal(params: { date?: string; lang: AstroLang }): Promise<RashifalDay> {
  return get<RashifalDay>(`/astrology/rashifal${query(params)}`, 900);
}

/** Dated festivals overlapping [from, to], in calendar order. */
export function getFestivalCalendar(from: string, to: string): Promise<Festival[]> {
  return get<Festival[]>(`/festivals${query({ from, to })}`, 300);
}

export function getBenefits(): Promise<NamedEntity[]> {
  return get<NamedEntity[]>('/benefits');
}

/** Short cache so slider edits in the admin panel show up within seconds. */
export function getHomeSlides(): Promise<HomeSlide[]> {
  return get<HomeSlide[]>('/home-slides', 15);
}

export function getProducts(params?: Record<string, string | undefined>): Promise<Product[]> {
  const qs = params
    ? `?${new URLSearchParams(
        Object.entries(params).filter(([, value]) => value) as [string, string][],
      ).toString()}`
    : '';
  return get<Product[]>(`/products${qs}`, 0);
}

export function getProduct(slug: string): Promise<Product> {
  return get<Product>(`/products/${slug}`, 0);
}

/** Admin edits to chadhava events should show at once, like products. */
export function getChadhavaEvents(): Promise<ChadhavaEvent[]> {
  return get<ChadhavaEvent[]>('/chadhava', 0);
}

export function getChadhavaEvent(slug: string): Promise<ChadhavaEvent> {
  return get<ChadhavaEvent>(`/chadhava/${encodeURIComponent(slug)}`, 0);
}

/** Public live-darshan sessions. Use revalidate 0-ish so "live now" stays fresh. */
export function getLiveSessions(status?: 'live' | 'upcoming' | 'ended'): Promise<LiveSession[]> {
  return get<LiveSession[]>(`/live${status ? `?status=${status}` : ''}`, 15);
}

export function getLiveSession(id: string): Promise<LiveSession> {
  return get<LiveSession>(`/live/${id}`, 15);
}

/* ------------------------------- Blog ------------------------------- */

export function getBlogPosts(category?: string): Promise<BlogPost[]> {
  return get<BlogPost[]>(
    `/blog${category ? `?category=${encodeURIComponent(category)}` : ''}`,
    30,
  );
}

export function getBlogCategories(): Promise<string[]> {
  return get<string[]>('/blog/categories', 30);
}

export function getBlogPost(slug: string): Promise<BlogPost> {
  return get<BlogPost>(`/blog/${slug}`, 30);
}
