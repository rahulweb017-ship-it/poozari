import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@poozari/shared'],
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
    // Uploads get unique file names and are never edited in place, so resized copies
    // can be kept for a month instead of being re-generated after the 60 s default.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    // Banner files are never edited in place: replace one under a new name.
    return [
      {
        source: '/home-slider/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
