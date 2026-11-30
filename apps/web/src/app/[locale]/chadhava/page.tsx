import { Link } from '@/i18n/navigation';
import { Price } from '@/lib/currency';
import { getChadhavaEvents } from '@/lib/server-api';
import { localized } from '@poozari/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

// Offerings edited by the admin should appear immediately.
export const revalidate = 0;

type Props = { params: { locale: string } };

interface Step {
  title: string;
  text: string;
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'chadhava' });
  return { title: `${t('metaTitle')} — poozari.com`, description: t('metaDescription') };
}

export default async function ChadhavaPage({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('chadhava');
  const steps = t.raw('steps') as Step[];
  const events = await getChadhavaEvents().catch(() => []);

  return (
    <div>
      <section
        className="relative overflow-hidden border-b bg-white py-14 sm:py-20"
        style={{ borderColor: 'hsl(var(--border) / 0.4)' }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accent-soft via-white to-primary/10" />
        <div className="app-container relative text-center">
          <span className="section-pill">{t('pill')}</span>
          <h1 className="section-heading mt-4">
            {t('titleLead')} <span className="text-accent">{t('titleAccent')}</span>
          </h1>
          <div className="section-bar mx-auto" aria-hidden="true" />
          <p className="section-subheading mx-auto">{t('subtitle')}</p>
        </div>
      </section>

      <section className="app-container py-12 sm:py-16">
        {events.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const title = localized(event, 'title', locale);
              const schedule = localized(event, 'scheduleLabel', locale);
              const cover = event.images[0];
              return (
                <article
                  key={event.id}
                  className="elevated-card gold-glow group flex h-full flex-col bg-white"
                >
                  <Link
                    href={`/chadhava/${event.slug}`}
                    className="relative block overflow-hidden bg-gradient-to-br from-saffron-100 to-orange-200"
                    style={{ aspectRatio: '16/10' }}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cover}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-6xl">🪔</div>
                    )}
                    {schedule ? (
                      <span className="absolute left-3 top-3 rounded-full bg-[#0b0f19]/90 px-3 py-1.5 text-3xs font-bold uppercase tracking-widest text-white">
                        {schedule}
                      </span>
                    ) : null}
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    {event.temple ? (
                      <div className="text-3xs font-bold uppercase tracking-widest text-accent">
                        {event.temple.name}
                        {event.temple.cityName ? `, ${event.temple.cityName}` : ''}
                      </div>
                    ) : null}
                    <h2 className="mt-1.5 font-display text-lg font-bold text-foreground transition-colors group-hover:text-accent">
                      <Link href={`/chadhava/${event.slug}`}>{title}</Link>
                    </h2>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {localized(event, 'summary', locale)}
                    </p>
                    <div
                      className="mt-auto flex items-end justify-between gap-3 border-t pt-5"
                      style={{ borderColor: 'hsl(var(--border) / 0.5)' }}
                    >
                      {event.fromPriceInr !== null ? (
                        <div>
                          <div className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">
                            {t('from')}
                          </div>
                          <div className="mt-0.5 text-lg font-black text-accent">
                            <Price amountInr={event.fromPriceInr} />
                          </div>
                        </div>
                      ) : (
                        <span />
                      )}
                      {event.bookingClosed ? (
                        <span className="badge bg-gray-100 text-gray-500">{t('bookingClosed')}</span>
                      ) : (
                        <Link
                          href={`/chadhava/${event.slug}`}
                          className="btn-primary text-3xs uppercase tracking-wider"
                        >
                          {t('offerNow')}
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="card mx-auto max-w-xl bg-white p-12 text-center">
            <div className="text-5xl">🪔</div>
            <h2 className="mt-4 font-display text-xl font-bold text-foreground">{t('emptyTitle')}</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t('emptyBody')}</p>
          </div>
        )}
      </section>

      <section className="border-t bg-white py-12 sm:py-16" style={{ borderColor: 'hsl(var(--border) / 0.4)' }}>
        <div className="app-container">
          <h2 className="section-heading text-center">{t('howTitle')}</h2>
          <div className="section-bar mx-auto" aria-hidden="true" />
          <ol className="mt-10 grid gap-5 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="card bg-white p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft font-display text-lg font-black text-accent">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">{step.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
