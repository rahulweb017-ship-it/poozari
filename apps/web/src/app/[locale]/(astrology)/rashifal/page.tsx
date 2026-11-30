import { SampleNote } from '@/components/astrology/sample-note';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { astroLang, longDate } from '@/lib/astro';
import { getRashifal } from '@/lib/server-api';
import { RASHIS, todayIn } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

export const revalidate = 900;

type Props = { params: { locale: string } };

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'astrology.rashifal' });
  const date = longDate(todayIn('Asia/Kolkata'), locale);
  return { title: `${t('metaTitle', { date })} — poozari.com`, description: t('metaDescription') };
}

export default async function RashifalPage({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('astrology.rashifal');
  const day = await getRashifal({ lang: astroLang(locale) }).catch(() => null);
  const date = day?.date ?? todayIn('Asia/Kolkata');

  return (
    <div>
      <PageHeader eyebrow={t('pill')} title={t('title')} lead={`${longDate(date, locale)}. ${t('lead')}`} />
      <section className="section--compact">
        <div className="app-container space-y-6">
          <SampleNote source={day?.source} />
          {day && day.textLang !== astroLang(locale) ? <p className="text-sm text-muted-foreground">{t('englishOnly')}</p> : null}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {RASHIS.map((r) => {
              const general = day?.signs.find((s) => s.sign === r.slug)?.predictions.find((p) => p.type === 'general') ??
                day?.signs.find((s) => s.sign === r.slug)?.predictions[0];
              return (
                <Link
                  key={r.slug}
                  href={`/rashifal/${r.slug}`}
                  className="elevated-card group flex flex-col bg-white p-6 transition hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-2xl text-accent" aria-hidden="true">
                      {r.symbol}
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-black group-hover:text-accent">{locale === 'hi' ? r.hi : r.en}</h2>
                      <p className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">
                        {locale === 'hi' ? r.vedic : `${r.vedic} · ${r.hi}`}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-3 text-sm text-muted-foreground">{general?.text ?? t('notReady')}</p>
                  <span className="mt-4 text-2xs font-bold uppercase tracking-wider text-accent">{t('readMore')} →</span>
                </Link>
              );
            })}
          </div>
          <div className="text-center">
            <Link href="/kundli" className="btn-outline">
              {t('findSign')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
