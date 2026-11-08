import { PoozariClient } from '@poozari/shared';
import Constants from 'expo-constants';
import { PixelRatio } from 'react-native';
import { t } from './i18n';

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string; siteUrl?: string };

/** `EXPO_PUBLIC_API_URL` points a dev build at a local API, e.g. http://10.0.2.2:4000/api. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || 'https://poozari.com/api';
export const SITE_URL = extra.siteUrl || 'https://poozari.com';

let token: string | null = null;

export function setApiToken(next: string | null) {
  token = next;
}

export const api = new PoozariClient({ baseUrl: API_URL, getToken: () => token });

/** API image paths may be relative to the site (uploads). */
export function absoluteUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * The optimizer only returns WebP when the request asks for it, and Android's image
 * loader does not by default, so without this a resized photo comes back as PNG,
 * over ten times larger. Pass as `headers` on every expo-image source.
 */
export const IMAGE_HEADERS = { Accept: 'image/webp,image/*;q=0.8' };

// Must match the website's Next.js image sizes; any other width is rejected with a 400.
const OPTIMIZER_WIDTHS = [64, 96, 128, 256, 384, 640, 750, 828, 1080];

/**
 * Uploaded photos are multi-megabyte PNGs, so site images go through the website's
 * Next.js optimizer, which returns a WebP resized for the space it is shown in.
 * `displayWidth` is the on-screen width in dp. Density is capped at 2x and a size
 * up to 15% smaller is accepted: on a phone the difference is invisible, while the
 * file is several times smaller and the same few sizes stay warm in the server cache.
 */
export function sizedImageUrl(url?: string | null, displayWidth = 400): string | undefined {
  const abs = absoluteUrl(url);
  if (!abs || !abs.startsWith(`${SITE_URL}/`) || !SITE_URL.startsWith('https://')) return abs;
  if (/\.(svg|gif)(\?|$)/i.test(abs)) return abs;
  const needed = displayWidth * Math.min(PixelRatio.get(), 2) * 0.85;
  const w = OPTIMIZER_WIDTHS.find((size) => size >= needed) ?? OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];
  return `${SITE_URL}/_next/image?url=${encodeURIComponent(abs)}&w=${w}&q=70`;
}

export function errorMessage(e: unknown, fallback = t('common.errors.generic')) {
  if (e instanceof Error && e.message) {
    if (/network request failed/i.test(e.message)) return t('common.errors.offline');
    return e.message;
  }
  return fallback;
}
