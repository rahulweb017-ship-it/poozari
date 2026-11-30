import { SampleNote } from '@/components/astrology/sample-note';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { astroLang, longDate } from '@/lib/astro';
import { getRashifal } from '@/lib/server-api';
import { RASHIS, todayIn } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

export const revalidate = 900;

type Props = { params: { locale: string; sign: string } };

function rashiOf(slug: string) {
  const r = RASHIS.find((x) => x.slug === slug);
  if (!r) notFound();
  return r;
}

export async function generateMetadata({ params: { locale, sign } }: Props): Promise<Metadata> {
  const r = rashiOf(sign);
  const t = await getTranslations({ locale, namespace: 'astrology.rashifal' });
  const name = locale === 'hi' ? r.hi : r.en;
  return {
    title: `${t('metaTitleSign', { sign: name, date: longDate(todayIn('Asia/Kolkata'), locale) })} — poozari.com`,
    description: t('metaDescription'),
  };
}

export default async function RashifalSignPage({ params: { locale, sign } }: Props) {
  setRequestLocale(locale);
  const r = rashiOf(sign);
  const t = await getTranslations('astrology.rashifal');
  const day = await getRashifal({ lang: astroLang(locale) }).catch(() => null);
  const date = day?.date ?? todayIn('Asia/Kolkata');
  const predictions = day?.signs.find((s) => s.sign === r.slug)?.predictions ?? [];
  const name = locale === 'hi' ? r.hi : r.en;

  return (
    <div>
      <PageHeader eyebrow={`${r.symbol} ${t('pill')}`} title={t('titleSign', { sign: name })} lead={`${r.vedic} · ${longDate(date, locale)}`} />
      <section className="section--compact">
        <div className="app-container max-w-4xl space-y-6">
          <SampleNote source={day?.source} />
          {day && day.textLang !== astroLang(locale) ? <p className="text-sm text-muted-foreground">{t('englishOnly')}</p> : null}
          {predictions.length ? (
            <div className="grid gap-5 md:grid-cols-2">
              {predictions.map((p) => (
                <article key={p.type} className={`card bg-white p-6 ${p.type === 'general' ? 'md:col-span-2' : ''}`}>
                  <h2 className="font-display text-base font-bold uppercase tracking-wider text-accent">
                    {t.has(`types.${p.type}`) ? t(`types.${p.type}` as never) : p.type}
                  </h2>
                  <p className="mt-3 leading-relaxed text-foreground" lang={day?.textLang}>
                    {p.text}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="card bg-white p-8 text-center text-sm">{t('notReady')}</p>
          )}

          <nav aria-label={t('otherSigns')}>
            <h2 className="mb-3 text-2xs font-bold uppercase tracking-wider text-muted-foreground">{t('otherSigns')}</h2>
            <div className="flex flex-wrap gap-2">
              {RASHIS.filter((x) => x.slug !== r.slug).map((x) => (
                <Link key={x.slug} href={`/rashifal/${x.slug}`} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm hover:text-accent">
                  <span aria-hidden="true">{x.symbol}</span> {locale === 'hi' ? x.hi : x.en}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </section>
    </div>
  );
}
