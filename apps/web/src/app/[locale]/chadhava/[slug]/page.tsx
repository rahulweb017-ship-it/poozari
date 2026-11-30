import { ChadhavaItemSelector } from '@/components/chadhava-item-selector';
import { ProductGallery } from '@/components/product-gallery';
import { Link } from '@/i18n/navigation';
import { getChadhavaEvent } from '@/lib/server-api';
import { localized } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

export const revalidate = 0;

type Props = { params: { slug: string; locale: string } };

interface Faq {
  q: string;
  a: string;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getChadhavaEvent(params.slug).catch(() => null);
  if (!event) return {};
  return {
    title: `${localized(event, 'title', params.locale)} — poozari.com`,
    description: localized(event, 'summary', params.locale),
  };
}

export default async function ChadhavaDetailPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations('chadhava');
  const faqs = t.raw('faq') as Faq[];
  const event = await getChadhavaEvent(params.slug).catch(() => null);
  if (!event) notFound();

  const locale = params.locale;
  const title = localized(event, 'title', locale);
  const description = localized(event, 'description', locale);
  const schedule = localized(event, 'scheduleLabel', locale);

  return (
    <div>
      <div className="border-b bg-white">
        <div className="app-container py-3.5">
          <nav className="flex items-center gap-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            <Link href="/chadhava" className="transition-colors hover:text-accent">
              {t('breadcrumb')}
            </Link>
            <span>/</span>
            <span className="truncate text-foreground">{title}</span>
          </nav>
        </div>
      </div>

      <main className="app-container py-10 sm:py-14">
        <div className="grid gap-9 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div>
            <ProductGallery images={event.images} name={title} />
          </div>

          <div className="lg:py-3">
            <span className="section-pill">{t('pill')}</span>
            <h1 className="mt-5 font-display text-3xl font-black leading-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            <div className="section-bar mt-5" aria-hidden="true" />

            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {event.temple ? (
                <div className="card bg-white p-4">
                  <dt className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">
                    {t('temple')}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">
                    {event.temple.name}
                    {event.temple.cityName ? `, ${event.temple.cityName}` : ''}
                  </dd>
                </div>
              ) : null}
              {schedule ? (
                <div className="card bg-white p-4">
                  <dt className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">
                    {t('when')}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">{schedule}</dd>
                </div>
              ) : null}
            </dl>

            {description ? (
              <p className="mt-6 whitespace-pre-line text-sm leading-7 text-muted-foreground">
                {description}
              </p>
            ) : null}

            {event.benefits.length ? (
              <div className="mt-6">
                <h2 className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">
                  {t('benefits')}
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {event.benefits.map((benefit) => (
                    <li key={benefit} className="badge bg-accent-soft text-accent">
                      {benefit}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <section id="offerings" className="mt-14">
          <h2 className="font-display text-2xl font-black text-foreground">{t('chooseTitle')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('chooseLead')}</p>
          <div className="mt-6">
            {event.bookingClosed ? (
              <p className="rounded-2xl border border-amber-100 bg-amber-50 p-5 text-sm font-semibold text-amber-800">
                {t('closedNotice')}
              </p>
            ) : (
              <ChadhavaItemSelector event={event} />
            )}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-black text-foreground">{t('faqTitle')}</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.q} className="card group bg-white p-5">
                <summary className="cursor-pointer list-none font-display text-sm font-bold text-foreground">
                  {faq.q}
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
