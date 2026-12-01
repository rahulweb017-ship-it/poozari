'use client';

import { CurrencySwitcher, LocaleSwitcher } from '@/components/locale-switcher';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

interface NavItem {
  href: string;
  key: string;
}

/** The four ways to book a puja, grouped under "Pujas". */
const PUJAS: readonly NavItem[] = [
  { href: '/puja?locationType=HOME', key: 'pujas' },
  { href: '/digital-puja', key: 'digitalPuja' },
  { href: '/teerth-puja', key: 'teerthPuja' },
  { href: '/live-darshan', key: 'liveDarshan' },
];

/** Main links, shown across the bar on desktop after "Pujas". */
const PRIMARY: readonly NavItem[] = [
  { href: '/chadhava', key: 'chadhava' },
  { href: '/products', key: 'products' },
  { href: '/temples', key: 'temples' },
  { href: '/astrology', key: 'astrology' },
];

/** Everything else, behind "More" on desktop and listed in full on mobile. */
const SECONDARY: readonly NavItem[] = [
  { href: '/about', key: 'about' },
  { href: '/how-it-works', key: 'howItWorks' },
  { href: '/blog', key: 'blog' },
  { href: '/deity', key: 'deity' },
  { href: '/faq', key: 'faq' },
  { href: '/contact', key: 'contact' },
  { href: '/become-a-pujari', key: 'becomePujari' },
];

const isCurrent = (pathname: string, href: string) => pathname === href.split('?')[0];

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/** A desktop dropdown. Closes on a click outside, on Escape, or on picking a link. */
function NavMenu({
  label,
  items,
  itemLabel,
  pathname,
  align = 'left',
}: {
  label: string;
  items: readonly NavItem[];
  itemLabel: (key: string) => string;
  pathname: string;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const active = items.some((n) => isCurrent(pathname, n.href));

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="nav-link flex items-center gap-1 py-1"
        aria-expanded={open}
        aria-current={active ? 'page' : undefined}
      >
        {label}
        <Chevron open={open} />
      </button>
      {open ? (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full z-50 mt-2 min-w-[13rem] overflow-hidden rounded-2xl border bg-white shadow-elevated`}
          style={{ borderColor: 'hsl(var(--border))' }}
        >
          {items.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className={`block px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-gray-50 ${
                isCurrent(pathname, n.href) ? 'text-accent' : 'text-black'
              }`}
            >
              {itemLabel(n.key)}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Navbar() {
  const { user, logout, ready } = useAuth();
  const pathname = usePathname();
  const t = useTranslations('nav');
  const [mobileOpen, setMobileOpen] = useState(false);

  // `usePathname` from @/i18n/navigation is locale-stripped, so these checks
  // work the same in every language.
  if (pathname.startsWith('/admin') || pathname.startsWith('/pandit')) return null;

  const label = (key: string) => t(key as never);

  const mobileLink = (n: NavItem, indent = false) => (
    <Link
      key={n.href}
      href={n.href}
      onClick={() => setMobileOpen(false)}
      className={`rounded-2xl py-3 text-base font-semibold transition-all ${indent ? 'pl-8 pr-4' : 'px-4'} ${
        isCurrent(pathname, n.href) ? 'bg-accent-soft text-accent shadow-sm' : 'text-black hover:bg-gray-50'
      }`}
    >
      {label(n.key)}
    </Link>
  );

  return (
    <>
      <header
        className="app-header sticky top-0 z-40 bg-white/70 backdrop-blur-md"
        style={{ borderBottomColor: 'hsl(var(--border) / 0.4)' }}
      >
        <div className="app-container flex h-16 items-center justify-between gap-3">
          {/* Logo / Brand */}
          <Link
            href="/"
            className="inline-block shrink-0 transition-transform duration-300 hover:scale-[1.02]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo.png"
              alt="Poozari — Aapki Aasta, Humara Kartavya"
              className="block h-12 w-auto"
            />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden items-center gap-6 xl:flex" aria-label={t('primaryAria')}>
            <NavMenu label={t('pujasMenu')} items={PUJAS} itemLabel={label} pathname={pathname} />
            {PRIMARY.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="nav-link py-1"
                aria-current={isCurrent(pathname, n.href) ? 'page' : undefined}
              >
                {label(n.key)}
              </Link>
            ))}
            <NavMenu label={t('more')} items={SECONDARY} itemLabel={label} pathname={pathname} align="right" />
          </nav>

          {/* Desktop: language, currency, auth */}
          <div className="hidden items-center gap-2.5 xl:flex">
            <LocaleSwitcher />
            <CurrencySwitcher />
            {ready && user ? (
              <>
                <Link href="/account/bookings" className="nav-link ml-1 py-1">
                  {t('myAccount')}
                </Link>
                <button onClick={logout} className="btn-outline text-xs !normal-case !tracking-normal">
                  {t('signOut')}
                </button>
              </>
            ) : (
              <>
                <Link href="/pandit/login" className="nav-link ml-1 py-1">
                  {t('panditLogin')}
                </Link>
                <Link href="/login" className="btn-primary text-xs !normal-case !tracking-normal">
                  {t('login')}
                </Link>
              </>
            )}
          </div>

          {/* Mobile: switchers stay reachable without opening the drawer */}
          <div className="flex items-center gap-2 xl:hidden">
            <LocaleSwitcher />
            <CurrencySwitcher />
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="btn--icon rounded-2xl border bg-white/50 transition-colors"
              style={{ borderColor: 'hsl(var(--border) / 0.5)' }}
              aria-label={mobileOpen ? t('close') : t('menu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm transition-opacity duration-300 xl:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="fixed inset-y-0 right-0 z-50 w-72 animate-slide-in-right overflow-y-auto border-l bg-white/95 shadow-2xl backdrop-blur-md xl:hidden"
            style={{ borderColor: 'hsl(var(--border))' }}
          >
            <div
              className="flex items-center justify-between border-b p-5"
              style={{ borderColor: 'hsl(var(--border) / 0.5)' }}
            >
              <span className="font-display font-black uppercase tracking-wider text-accent">
                {t('menu')}
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                className="btn--icon rounded-xl"
                aria-label={t('close')}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>
            <nav className="flex flex-col gap-1 p-5">
              <p className="px-4 pb-1 pt-2 text-base font-bold text-black">{t('pujasMenu')}</p>
              {PUJAS.map((n) => mobileLink(n, true))}
              <div className="my-2 border-t" style={{ borderColor: 'hsl(var(--border) / 0.5)' }} />
              {[...PRIMARY, ...SECONDARY].map((n) => mobileLink(n))}
            </nav>
            <div className="border-t p-5" style={{ borderColor: 'hsl(var(--border) / 0.5)' }}>
              {ready && user ? (
                <div className="space-y-3">
                  <Link
                    href="/account/bookings"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-2xl px-4 py-3 text-base font-semibold text-black hover:bg-gray-50"
                  >
                    {t('myAccount')}
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="btn-outline w-full text-xs !normal-case !tracking-normal"
                  >
                    {t('signOut')}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full text-xs !normal-case !tracking-normal"
                  >
                    {t('login')}
                  </Link>
                  <Link
                    href="/pandit/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline w-full text-xs !normal-case !tracking-normal"
                  >
                    {t('panditLogin')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
