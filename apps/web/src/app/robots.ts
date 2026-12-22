import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://poozari.com').replace(/\/$/, '');

/** Keep private and transactional pages out of search; point crawlers at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['/admin', '/account', '/pandit', '/login', '/checkout', '/book'];
  const localized = ['hi', 'fr', 'es'].flatMap((l) => privatePaths.map((p) => `/${l}${p}`));
  return {
    rules: { userAgent: '*', allow: '/', disallow: [...privatePaths, ...localized, '/api/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
