import { SampleNote } from '@/components/astrology/sample-note';
import { Link } from '@/i18n/navigation';
import { astroLang, longDate, shortDate, timeAt, windowAt } from '@/lib/astro';
import { getFestivalCalendar, getPanchang, getRashifal } from '@/lib/server-api';
import { addDays, defaultPlace, RASHIS, todayIn, type Festival } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

export const revalidate = 900;

type Props = { params: { locale: string } };

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'astrology.hub' });
  return { title: `${t('metaTitle')} — poozari.com`, description: t('lead') };
}

const TOOLS = [
  { key: 'panchang', href: '/panchang', icon: '🗓️' },
  { key: 'kundli', href: '/kundli', icon: '🪐' },
  { key: 'matching', href: '/kundli-matching', icon: '💞' },
  { key: 'rashifal', href: '/rashifal', icon: '♈' },
  { key: 'festivals', href: '/festivals', icon: '🪔' },
] as const;

export default async function AstrologyHubPage({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('astrology.hub');
  const tp = await getTranslations('astrology.panchang');
  const lang = astroLang(locale);
  const place = defaultPlace();
  const today = todayIn(place.tz);
  const [panchang, rashifal, festivals] = await Promise.all([
    getPanchang({ place: place.slug, lang }).catch(() => null),
    getRashifal({ lang }).catch(() => null),
    getFestivalCalendar(today, addDays(today, 120)).catch(() => [] as Festival[]),
  ]);
  const placeLabel = locale === 'hi' ? place.nameHi : place.name;

  return (
    <div>
      <section className="border-b bg-gradient-to-b from-accent-soft to-transparent" style={{ borderColor: 'hsl(var(--border) / 0.3)' }}>
        <div className="app-container py-12 sm:py-16">
          <div className="flex flex-col items-center text-center">
            <span className="section-pill">{t('pill')}</span>
            <h1 className="section-heading mt-3">
              {t('titleLead')} <span className="text-accent">{t('titleAccent')}</span>
            </h1>
            <div className="section-bar mx-auto" aria-hidden="true" />
            <p className="section-subheading mx-auto">{t('lead')}</p>
          </div>
        </div>
      </section>

      <section className="section--compact">
        <div className="app-container space-y-10">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {TOOLS.map((tool) => (
              <Link key={tool.key} href={tool.href} className="elevated-card group flex flex-col bg-white p-6 transition hover:-translate-y-0.5">
                <span className="text-3xl" aria-hidden="true">{tool.icon}</span>
                <h2 className="mt-3 font-display text-lg font-black group-hover:text-accent">{t(`tools.${tool.key}.title`)}</h2>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{t(`tools.${tool.key}.body`)}</p>
                <span className="mt-4 text-2xs font-bold uppercase tracking-wider text-accent">{t('open')} →</span>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
            <section className="card bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-black">{t('todayIn', { place: placeLabel })}</h2>
                <p className="text-xs text-muted-foreground">{longDate(today, locale)}</p>
              </div>
              {panchang ? (
                <>
                  <div className="mt-3">
                    <SampleNote source={panchang.source} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[
                      [tp('fields.tithi'), `${panchang.tithi.paksha ? `${panchang.tithi.paksha}, ` : ''}${panchang.tithi.name}`],
                      [tp('fields.nakshatra'), panchang.nakshatra.name],
                      [tp('fields.yoga'), panchang.yoga.name],
                      [tp('fields.sunrise'), timeAt(panchang.sunrise, panchang.place.tz, locale)],
                      [tp('fields.sunset'), timeAt(panchang.sunset, panchang.place.tz, locale)],
                      [tp('fields.rahu'), windowAt(panchang.rahuKaal, panchang.place.tz, locale)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-accent-soft p-3">
                        <dt className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
                        <dd className="mt-1 text-sm font-semibold">{value || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : null}
              <Link href="/panchang" className="btn-outline mt-5 inline-flex">
                {t('fullPanchang')}
              </Link>
            </section>

            <section className="card bg-white p-6">
              <h2 className="font-display text-lg font-black">{t('upcoming')}</h2>
              {festivals.length ? (
                <ul className="mt-4 space-y-2">
                  {festivals.slice(0, 6).map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 rounded-2xl bg-accent-soft px-4 py-2.5">
                      <span className="font-semibold">{locale === 'hi' && f.nameHi ? f.nameHi : f.name}</span>
                      <time dateTime={f.date ?? undefined} className="text-xs font-bold text-accent">
                        {shortDate(f.date as string, locale)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">{t('noFestivals')}</p>
              )}
              <Link href="/festivals" className="btn-outline mt-5 inline-flex">
                {t('allFestivals')}
              </Link>
            </section>
          </div>

          <section>
            <h2 className="mb-4 font-display text-lg font-black">{t('todayRashifal')}</h2>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {RASHIS.map((r) => {
                const text = rashifal?.signs.find((s) => s.sign === r.slug)?.predictions[0]?.text;
                return (
                  <Link
                    key={r.slug}
                    href={`/rashifal/${r.slug}`}
                    title={text}
                    className="flex flex-col items-center rounded-2xl bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:text-accent"
                  >
                    <span className="text-2xl text-accent" aria-hidden="true">{r.symbol}</span>
                    <span className="mt-1 text-sm font-bold">{locale === 'hi' ? r.hi : r.en}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
