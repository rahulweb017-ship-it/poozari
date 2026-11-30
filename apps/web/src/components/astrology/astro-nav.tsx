'use client';

import { Link, usePathname } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';

const ITEMS = [
  { href: '/astrology', key: 'hub' },
  { href: '/panchang', key: 'panchang' },
  { href: '/kundli', key: 'kundli' },
  { href: '/kundli-matching', key: 'matching' },
  { href: '/rashifal', key: 'rashifal' },
  { href: '/festivals', key: 'festivals' },
] as const;

/** Tabs that tie the astrology pages together. */
export function AstroNav() {
  const t = useTranslations('astrology.nav');
  const pathname = usePathname();
  return (
    <nav className="border-b bg-white/60" style={{ borderColor: 'hsl(var(--border) / 0.4)' }} aria-label={t('aria')}>
      <div className="app-container flex gap-2 overflow-x-auto py-3">
        {ITEMS.map((item) => {
          const active =
            item.href === '/astrology' ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-2xs font-bold uppercase tracking-wider transition-colors ${
                active ? 'bg-accent text-white shadow-sm' : 'bg-white text-gray-500 hover:text-accent'
              }`}
            >
              {t(item.key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
