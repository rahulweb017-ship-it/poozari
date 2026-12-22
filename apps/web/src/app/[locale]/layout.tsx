import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';
import { WhatsappFab } from '@/components/whatsapp';
import { routing } from '@/i18n/routing';
import { AuthProvider } from '@/lib/auth';
import { CurrencyProvider } from '@/lib/currency';
import type { Metadata } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { Cormorant_Garamond, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import '../globals.css';

const displayFont = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-display',
});

const sansFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-sans',
});

// Plus Jakarta Sans has no Devanagari glyphs, so Hindi would otherwise fall
// back to whatever the device happens to have. This keeps हिन्दी on-brand.
const devanagariFont = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-devanagari',
});

/** Google Ads tag ID for gtag.js. */
const GOOGLE_TAG_ID = 'AW-18512449566';

/** Google Tag Manager container ID. */
const GTM_ID = 'GTM-NNSQ4RTQ';

type LocaleParams = { locale: string };

/** Pre-render one shell per language. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params: { locale },
}: {
  params: LocaleParams;
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function LocaleLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: LocaleParams;
}) {
  if (!hasLocale(routing.locales, locale)) notFound();
  // Lets pages below render statically instead of per-request.
  setRequestLocale(locale);
  const messages = await getMessages();

  /*
   * Only the namespaces client components actually read are handed to the
   * browser. Server components keep using `getTranslations`, which reads the
   * full catalogue — so the long policy text (over half of every catalogue)
   * never ships in the page payload.
   *
   * Add a namespace here when a *client* component starts translating with it,
   * or `useTranslations` will not find its keys.
   */
  const clientNamespaces = [
    'nav',
    'common',
    'currencyNote',
    'whatsapp',
    'contact',
    'enquiry',
    'becomePujari',
    'booking',
    'liveCarousel',
    'heroSlider',
    'login',
    'account',
    'live',
    'products',
    'productCheckout',
    'payNow',
    'chadhava',
  ] as const;
  const clientMessages = Object.fromEntries(
    clientNamespaces.filter((key) => key in messages).map((key) => [key, messages[key]]),
  );
  // Only the astrology sections that client components read; the hub, month,
  // rashifal and festival copy is rendered on the server.
  const astrology = messages.astrology as Record<string, unknown> | undefined;
  if (astrology) {
    clientMessages.astrology = Object.fromEntries(
      ['nav', 'common', 'birth', 'place', 'panchang', 'kundli', 'matching', 'profiles']
        .filter((key) => key in astrology)
        .map((key) => [key, astrology[key]]),
    );
  }

  return (
    <html
      lang={locale}
      className={`${displayFont.variable} ${sansFont.variable} ${devanagariFont.variable}`}
    >
      <head>
        <meta name="theme-color" content="#faf6f0" />
        <meta name="google-site-verification" content="zE7IqJ-7d6ww5fTx-6YRKThfjXoxHgMocvqcasy37rg" />
        {/* Google tag (gtag.js), Google Ads. Plain tags so it sits in <head> as Google asks. */}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_TAG_ID}');`,
          }}
        />
        {/* Google Tag Manager. gtm.start is what GTM's page-view triggers listen for. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`,
          }}
        />
        <script async src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
      </head>
      <body className="min-h-screen bg-transparent antialiased">
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <AuthProvider>
            <CurrencyProvider>
              <Navbar />
              <main id="main-content" className="min-h-[70vh]">
                {children}
              </main>
              <Footer />
              {/* Persistent chat button, public pages only. */}
              <WhatsappFab />
            </CurrencyProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
