import { PanchangControls } from '@/components/astrology/panchang-controls';
import { SampleNote } from '@/components/astrology/sample-note';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { astroLang, longDate, timeAt, windowAt } from '@/lib/astro';
import { placeFromSearch, placeQuery } from '@/lib/astro-place';
import { getPanchang } from '@/lib/server-api';
import { isRealDate, todayIn, type PanchangDay, type PanchangSpan } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type Props = { params: { locale: string }; searchParams: Record<string, string | undefined> };

function resolve({ params: { locale }, searchParams }: Props) {
  const { place, api } = placeFromSearch(searchParams, locale);
  const date = searchParams.date && isRealDate(searchParams.date) ? searchParams.date : todayIn(place.tz);
  return { locale, place, api, date };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, place, date } = resolve(props);
  const t = await getTranslations({ locale, namespace: 'astrology.panchang' });
  const vars = { place: place.name, date: longDate(date, locale) };
  return { title: `${t('metaTitle', vars)} — poozari.com`, description: t('metaDescription', vars) };
}

export default async function PanchangPage(props: Props) {
  const { locale, place, api, date } = resolve(props);
  setRequestLocale(locale);
  const t = await getTranslations('astrology.panchang');
  const tc = await getTranslations('astrology.common');
  const day = await getPanchang({ ...api, date, lang: astroLang(locale) }).catch(() => null);
  const [year, month] = date.split('-').map(Number);

  return (
    <div>
      <PageHeader eyebrow={t('pill')} title={t('title', { place: place.name })} lead={longDate(date, locale)} />
      <section className="section--compact">
        <div className="app-container space-y-6">
          <PanchangControls date={date} place={place} />
          {day ? <PanchangBody day={day} locale={locale} /> : <p role="alert" className="card bg-white p-8 text-center text-sm">{tc('error')}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{tc('timesIn', { place: place.name, tz: place.tz })}</p>
            <Link href={`/panchang/${year}/${month}?${placeQuery(place)}`} className="btn-outline">
              {t('viewMonth')}
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <article className="card bg-white p-6">
              <h2 className="font-display text-lg font-bold">{t('explainerTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('explainer1')}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('explainer2')}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('explainer3')}</p>
            </article>
            <aside className="card bg-accent-soft p-6">
              <h2 className="font-display text-lg font-bold">{t('ctaTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('ctaBody')}</p>
              <Link href="/puja" className="btn-primary mt-5 inline-flex">
                {t('ctaButton')}
              </Link>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

async function PanchangBody({ day, locale }: { day: PanchangDay; locale: string }) {
  const t = await getTranslations('astrology.panchang');
  const tc = await getTranslations('astrology.common');
  const tz = day.place.tz;
  const span = (s: PanchangSpan) => (
    <>
      {s.name || '—'}
      {s.endsAt ? <span className="block text-xs font-normal text-muted-foreground">{tc('till', { time: timeAt(s.endsAt, tz, locale) })}</span> : null}
    </>
  );
  const named = new Set([day.abhijitMuhurat, day.rahuKaal, day.gulikaKaal, day.yamagandaKaal].filter(Boolean).map((w) => w?.start));
  const others = [...day.auspicious.map((g) => ({ ...g, good: true })), ...day.inauspicious.map((g) => ({ ...g, good: false }))]
    .map((g) => ({ ...g, windows: g.windows.filter((w) => !named.has(w.start)) }))
    .filter((g) => g.windows.length);

  return (
    <div className="space-y-6">
      <SampleNote source={day.source} />
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card title={t('sections.core')}>
          <Row label={t('fields.vaara')}>{day.vaara}</Row>
          <Row label={t('fields.tithi')}>
            {day.tithi.paksha ? <span className="block text-xs font-normal text-muted-foreground">{day.tithi.paksha}</span> : null}
            {span(day.tithi)}
          </Row>
          <Row label={t('fields.nakshatra')}>{span(day.nakshatra)}</Row>
          <Row label={t('fields.yoga')}>{span(day.yoga)}</Row>
          <Row label={t('fields.karana')}>{span(day.karana)}</Row>
        </Card>
        <Card title={t('sections.sunMoon')}>
          <Row label={t('fields.sunrise')}>{timeAt(day.sunrise, tz, locale)}</Row>
          <Row label={t('fields.sunset')}>{timeAt(day.sunset, tz, locale)}</Row>
          <Row label={t('fields.moonrise')}>{timeAt(day.moonrise, tz, locale)}</Row>
          <Row label={t('fields.moonset')}>{timeAt(day.moonset, tz, locale)}</Row>
        </Card>
        <Card title={t('sections.auspicious')} tone="good">
          <Row label={t('fields.abhijit')}>{windowAt(day.abhijitMuhurat, tz, locale)}</Row>
          {others.filter((g) => g.good).map((g) => (
            <Row key={g.name} label={g.name}>
              {g.windows.map((w) => (
                <span key={w.start} className="block">{windowAt(w, tz, locale)}</span>
              ))}
            </Row>
          ))}
        </Card>
        <Card title={t('sections.inauspicious')} tone="bad">
          <Row label={t('fields.rahu')}>{windowAt(day.rahuKaal, tz, locale)}</Row>
          <Row label={t('fields.gulika')}>{windowAt(day.gulikaKaal, tz, locale)}</Row>
          <Row label={t('fields.yamaganda')}>{windowAt(day.yamagandaKaal, tz, locale)}</Row>
          {others.filter((g) => !g.good).map((g) => (
            <Row key={g.name} label={g.name}>
              {g.windows.map((w) => (
                <span key={w.start} className="block">{windowAt(w, tz, locale)}</span>
              ))}
            </Row>
          ))}
        </Card>
        <Card title={t('sections.calendar')}>
          <Row label={t('fields.monthAmanta')}>{day.monthAmanta ?? '—'}</Row>
          <Row label={t('fields.monthPurnimanta')}>{day.monthPurnimanta ?? '—'}</Row>
          <Row label={t('fields.vikramSamvat')}>{day.vikramSamvat ? `${day.vikramSamvat.year} ${day.vikramSamvat.name}` : '—'}</Row>
          <Row label={t('fields.shakaSamvat')}>{day.shakaSamvat ? `${day.shakaSamvat.year} ${day.shakaSamvat.name}` : '—'}</Row>
        </Card>
        <Card title={t('sections.signs')}>
          <Row label={t('fields.sunSign')}>{day.sunSign ?? '—'}</Row>
          <Row label={t('fields.moonSign')}>{day.moonSign ?? '—'}</Row>
          <Row label={t('fields.ritu')}>{day.ritu ?? '—'}</Row>
          <Row label={t('fields.ayana')}>{day.ayana ?? '—'}</Row>
          <Row label={t('fields.dishaShool')}>{day.dishaShool ?? '—'}</Row>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, tone, children }: { title: string; tone?: 'good' | 'bad'; children: React.ReactNode }) {
  const bar = tone === 'good' ? 'bg-green-600' : tone === 'bad' ? 'bg-red-600' : 'bg-accent';
  return (
    <section className="elevated-card bg-white p-6">
      <h2 className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-wider">
        <span className={`h-4 w-1 rounded-full ${bar}`} aria-hidden="true" />
        {title}
      </h2>
      <dl className="mt-4 divide-y" style={{ borderColor: 'hsl(var(--border) / 0.4)' }}>
        {children}
      </dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}
