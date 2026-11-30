import { SampleNote } from '@/components/astrology/sample-note';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { astroLang, longDate, monthName, timeAt } from '@/lib/astro';
import { placeFromSearch, placeQuery } from '@/lib/astro-place';
import { getPanchangMonth } from '@/lib/server-api';
import { todayIn, weekdayOf } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

type Props = {
  params: { locale: string; year: string; month: string };
  searchParams: Record<string, string | undefined>;
};

function resolve({ params, searchParams }: Props) {
  const year = Number(params.year);
  const month = Number(params.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || year < 1900 || year > 2100 || month < 1 || month > 12) notFound();
  const { place, api } = placeFromSearch(searchParams, params.locale);
  return { locale: params.locale, year, month, place, api };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, year, month, place } = resolve(props);
  const t = await getTranslations({ locale, namespace: 'astrology.month' });
  return { title: `${t('metaTitle', { month: monthName(year, month, locale), year, place: place.name })} — poozari.com` };
}

const shift = (year: number, month: number, by: number) => {
  const m = year * 12 + (month - 1) + by;
  return { year: Math.floor(m / 12), month: (m % 12) + 1 };
};

export default async function PanchangMonthPage(props: Props) {
  const { locale, year, month, place, api } = resolve(props);
  setRequestLocale(locale);
  const t = await getTranslations('astrology.month');
  const tc = await getTranslations('astrology.common');
  const data = await getPanchangMonth({ ...api, year, month, lang: astroLang(locale) }).catch(() => null);
  const prev = shift(year, month, -1);
  const next = shift(year, month, 1);
  const pq = placeQuery(place);
  const today = todayIn(place.tz);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const lead = weekdayOf(first);
  // Weekday headings from a known Sunday (2023-01-01), in the reader's language.
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + i))),
  );

  return (
    <div>
      <PageHeader
        eyebrow={t('pill')}
        title={t('title', { month: monthName(year, month, locale), year })}
        lead={t('lead', { place: place.name })}
      />
      <section className="section--compact">
        <div className="app-container space-y-6">
          <div className="flex items-center justify-between gap-3">
            <Link href={`/panchang/${prev.year}/${prev.month}?${pq}`} className="btn-outline">
              ‹ {t('previous')}
            </Link>
            <Link href={`/panchang/${next.year}/${next.month}?${pq}`} className="btn-outline">
              {t('next')} ›
            </Link>
          </div>

          {data ? (
            <>
              <SampleNote source={data.source} />
              <div className="overflow-x-auto">
                <div className="grid min-w-[720px] grid-cols-7 gap-2">
                  {weekdays.map((w) => (
                    <div key={w} className="pb-1 text-center text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                      {w}
                    </div>
                  ))}
                  {Array.from({ length: lead }, (_, i) => (
                    <div key={`blank-${i}`} aria-hidden="true" />
                  ))}
                  {data.days.map((d) => {
                    const isToday = d.date === today;
                    return (
                      <Link
                        key={d.date}
                        href={`/panchang?date=${d.date}&${pq}`}
                        aria-label={t('openDay', { date: longDate(d.date, locale) })}
                        className={`flex min-h-[120px] flex-col rounded-2xl border bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                          isToday ? 'ring-2 ring-accent' : ''
                        }`}
                        style={{ borderColor: 'hsl(var(--border) / 0.5)' }}
                      >
                        <span className="font-display text-lg font-black text-foreground">{Number(d.date.slice(8))}</span>
                        <span className="text-xs font-semibold text-accent">{d.tithi.name}</span>
                        <span className="text-3xs uppercase tracking-wider text-muted-foreground">{d.tithi.paksha}</span>
                        <span className="mt-0.5 text-2xs text-muted-foreground">{d.nakshatra.name}</span>
                        <span className="mt-auto flex flex-wrap gap-1 pt-1">
                          {d.observances.map((o) => (
                            <span key={o} className="rounded-full bg-amber-100 px-2 py-0.5 text-3xs font-bold text-amber-900">
                              {t(`observances.${o}` as never)}
                            </span>
                          ))}
                          {d.festivals.map((f) => (
                            <span key={f.id} className="rounded-full bg-accent px-2 py-0.5 text-3xs font-bold text-white">
                              {locale === 'hi' && f.nameHi ? f.nameHi : f.name}
                            </span>
                          ))}
                        </span>
                        <span className="sr-only">{t('sunrise', { time: timeAt(d.sunrise, place.tz, locale) })}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{tc('timesIn', { place: place.name, tz: place.tz })}</p>
            </>
          ) : (
            <p role="alert" className="card bg-white p-8 text-center text-sm">
              {tc('error')}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
