import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { longDate, monthName, shortDate } from '@/lib/astro';
import { getFestivalCalendar } from '@/lib/server-api';
import { addDays, FESTIVAL_KINDS, todayIn, type Festival, type FestivalKind } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

export const revalidate = 300;

type Props = { params: { locale: string }; searchParams: Record<string, string | undefined> };

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'astrology.festivals' });
  return { title: `${t('metaTitle')} — poozari.com`, description: t('metaDescription') };
}

export default async function FestivalsPage({ params: { locale }, searchParams }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('astrology.festivals');
  const today = todayIn('Asia/Kolkata');
  const kind = FESTIVAL_KINDS.includes(searchParams.kind as FestivalKind) ? (searchParams.kind as FestivalKind) : null;
  const all = await getFestivalCalendar(today, addDays(today, 366)).catch(() => [] as Festival[]);
  const festivals = kind ? all.filter((f) => f.kind === kind) : all;
  const kindsPresent = FESTIVAL_KINDS.filter((k) => all.some((f) => f.kind === k));

  // Group by month of the start date.
  const groups = new Map<string, Festival[]>();
  for (const f of festivals) {
    const key = (f.date as string).slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const [y, m] = today.split('-').map(Number);

  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-2xs font-bold uppercase tracking-wider ${active ? 'bg-accent text-white' : 'bg-white text-gray-600 hover:text-accent'}`;

  return (
    <div>
      <PageHeader eyebrow={t('pill')} title={t('title')} lead={t('lead')} />
      <section className="section--compact">
        <div className="app-container max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {kindsPresent.length > 1 ? (
              <nav className="flex flex-wrap gap-2" aria-label={t('pill')}>
                <Link href="/festivals" className={chip(!kind)} aria-current={!kind ? 'page' : undefined}>
                  {t('kinds.ALL')}
                </Link>
                {kindsPresent.map((k) => (
                  <Link key={k} href={`/festivals?kind=${k}`} className={chip(kind === k)} aria-current={kind === k ? 'page' : undefined}>
                    {t(`kinds.${k}`)}
                  </Link>
                ))}
              </nav>
            ) : (
              <span />
            )}
            <Link href={`/panchang/${y}/${m}`} className="btn-outline">
              {t('monthly')}
            </Link>
          </div>

          {festivals.length ? (
            [...groups.entries()].map(([ym, list]) => {
              const [gy, gm] = ym.split('-').map(Number);
              return (
                <section key={ym}>
                  <h2 className="mb-3 font-display text-lg font-black uppercase tracking-wider text-accent">
                    {monthName(gy, gm, locale)} {gy}
                  </h2>
                  <ol className="space-y-3">
                    {list.map((f) => (
                      <li key={f.id} className="card flex flex-col gap-4 bg-white p-5 sm:flex-row sm:items-center">
                        <time dateTime={f.date ?? undefined} className="flex w-20 shrink-0 flex-col items-center rounded-2xl bg-accent-soft py-2 text-accent">
                          <span className="font-display text-2xl font-black">{Number(f.date?.slice(8))}</span>
                          <span className="text-3xs font-bold uppercase tracking-wider">{shortDate(f.date as string, locale).replace(/^\d+\s*/, '')}</span>
                        </time>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-lg font-bold">{locale === 'hi' && f.nameHi ? f.nameHi : f.name}</span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-3xs font-bold uppercase text-amber-900">{t(`kinds.${f.kind}`)}</span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {longDate(f.date as string, locale)}
                            {f.dateEnd && f.dateEnd !== f.date ? ` – ${longDate(f.dateEnd, locale)}` : ''}
                          </p>
                          {(locale === 'hi' && f.descriptionHi) || f.description ? (
                            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{locale === 'hi' && f.descriptionHi ? f.descriptionHi : f.description}</p>
                          ) : null}
                        </div>
                        {f.pujas[0] ? (
                          <Link href={`/puja/${f.pujas[0].slug}`} className="btn-primary shrink-0">
                            {t('bookPuja', { puja: locale === 'hi' && f.pujas[0].titleHi ? f.pujas[0].titleHi : f.pujas[0].title })}
                          </Link>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })
          ) : (
            <p className="card bg-white p-10 text-center text-sm text-muted-foreground">{t('empty')}</p>
          )}
        </div>
      </section>
    </div>
  );
}
