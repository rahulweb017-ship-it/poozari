'use client';

import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { payChadhavaOrder } from '@/lib/chadhava-pay';
import { decodeSelection } from '@/lib/chadhava-selection';
import { api } from '@/lib/client';
import { Price, PriceNote } from '@/lib/currency';
import { formatInr, localized, UserRole, type ChadhavaEvent } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';

function ChadhavaCheckout() {
  const t = useTranslations('chadhava.checkout');
  const locale = useLocale();
  const { user, ready } = useAuth();
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const rawItems = search.get('items') ?? '';

  const [event, setEvent] = useState<ChadhavaEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    devoteeName: '',
    gotra: '',
    sankalp: '',
    contactPhone: '',
    contactEmail: '',
  });

  useEffect(() => {
    const next = `/checkout/chadhava/${params.slug}?items=${rawItems}`;
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(next)}`);
    else if (ready && user?.role !== UserRole.CUSTOMER) router.replace('/chadhava');
  }, [ready, user, router, params.slug, rawItems]);

  useEffect(() => {
    api
      .getChadhavaEvent(params.slug)
      .then(setEvent)
      .catch((e: any) => setError(e.message ?? t('errorLoad')))
      .finally(() => setLoading(false));
  }, [params.slug, t]);

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      devoteeName: current.devoteeName || user.name,
      contactPhone: current.contactPhone || user.phone || '',
      contactEmail: current.contactEmail || user.email || '',
    }));
    // The profile's gotra pre-fills the sankalp, as on puja bookings.
    api
      .myProfile()
      .then((profile) => setForm((current) => ({ ...current, gotra: current.gotra || profile.gotra || '' })))
      .catch(() => undefined);
  }, [user]);

  // Only items the event still offers, clamped to their limits.
  const lines = useMemo(() => {
    if (!event) return [];
    const selection = decodeSelection(rawItems);
    return event.items
      .filter((item) => selection[item.id])
      .map((item) => ({ item, quantity: Math.min(selection[item.id], item.maxQuantity) }));
  }, [event, rawItems]);
  const total = lines.reduce((sum, { item, quantity }) => sum + item.priceInr * quantity, 0);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const canSubmit =
    event &&
    !event.bookingClosed &&
    lines.length > 0 &&
    form.devoteeName.trim().length >= 2 &&
    form.contactPhone.trim().length >= 10;

  async function submit() {
    if (!event || !canSubmit) return;
    setError('');
    setSubmitting(true);
    try {
      const order = await api.createChadhavaOrder({
        eventId: event.id,
        items: lines.map(({ item, quantity }) => ({ itemId: item.id, quantity })),
        devoteeName: form.devoteeName.trim(),
        gotra: form.gotra.trim(),
        sankalp: form.sankalp.trim(),
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim() || undefined,
      });
      // The order is saved as unpaid first, so abandoning the modal loses nothing.
      await payChadhavaOrder({
        orderId: order.id,
        description: localized(event, 'title', 'en'),
        prefill: { name: form.devoteeName, contact: form.contactPhone, email: form.contactEmail },
        onPaid: () => router.push(`/account/chadhava/${order.id}?paid=1`),
        onDismiss: () => {
          setSubmitting(false);
          setError(t('paymentCancelled'));
        },
        onError: (message) => {
          setSubmitting(false);
          setError(message);
        },
      });
    } catch (e: any) {
      setError(e.message ?? t('errorCheckout'));
      setSubmitting(false);
    }
  }

  if (!ready || !user || user.role !== UserRole.CUSTOMER) return null;
  if (loading) {
    return <div className="app-container py-16 text-center text-muted-foreground">{t('loading')}</div>;
  }
  if (!event) {
    return <div className="app-container py-16 text-center text-red-600">{error || t('notFound')}</div>;
  }
  if (!lines.length) {
    return (
      <div className="app-container py-16 text-center">
        <p className="text-sm text-muted-foreground">{t('nothingSelected')}</p>
        <Link href={`/chadhava/${event.slug}#offerings`} className="btn-primary mt-6 inline-flex">
          {t('chooseAgain')}
        </Link>
      </div>
    );
  }

  const title = localized(event, 'title', locale);

  return (
    <main className="app-container py-8 sm:py-12">
      <Link
        href={`/chadhava/${event.slug}`}
        className="text-2xs font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-accent"
      >
        ← {t('back')}
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <section>
          <span className="section-pill">{t('pill')}</span>
          <h1 className="mt-4 font-display text-3xl font-black text-foreground">{t('title')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>

          {error ? (
            <p className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            <Field label={`${t('devoteeName')} *`}>
              <input
                className="input"
                autoComplete="name"
                value={form.devoteeName}
                onChange={(e) => update('devoteeName', e.target.value)}
              />
            </Field>
            <Field label={t('gotra')} hint={t('gotraHint')}>
              <input className="input" value={form.gotra} onChange={(e) => update('gotra', e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t('sankalp')}>
                <textarea
                  className="input"
                  rows={2}
                  maxLength={500}
                  placeholder={t('sankalpPlaceholder')}
                  value={form.sankalp}
                  onChange={(e) => update('sankalp', e.target.value)}
                />
              </Field>
            </div>
            <Field label={`${t('mobile')} *`}>
              <input
                className="input"
                inputMode="tel"
                autoComplete="tel"
                value={form.contactPhone}
                onChange={(e) => update('contactPhone', e.target.value)}
              />
            </Field>
            <Field label={t('email')} hint={t('emailHint')}>
              <input
                className="input"
                type="email"
                autoComplete="email"
                value={form.contactEmail}
                onChange={(e) => update('contactEmail', e.target.value)}
              />
            </Field>
          </div>
        </section>

        <aside>
          <div className="elevated-card sticky top-20 bg-white p-6">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-widest text-foreground">
              {t('summary')}
            </h2>
            <p className="mt-3 font-display text-base font-bold text-foreground">{title}</p>
            {event.temple ? (
              <p className="text-xs text-muted-foreground">{event.temple.name}</p>
            ) : null}
            <ul className="mt-5 space-y-2 border-t pt-4 text-xs">
              {lines.map(({ item, quantity }) => (
                <li key={item.id} className="flex items-center justify-between gap-3 text-muted-foreground">
                  <span>
                    {localized(item, 'name', locale)} × {quantity}
                  </span>
                  <span className="font-bold text-foreground">
                    <Price amountInr={item.priceInr * quantity} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t pt-4">
              <span className="text-xs font-black uppercase tracking-wider text-foreground">{t('total')}</span>
              <span className="font-display text-xl font-black text-accent">
                <Price amountInr={total} />
              </span>
            </div>
            {/* The card is charged in rupees, so a non-INR reader sees the exact amount first. */}
            <PriceNote amountInr={total} className="block pt-1 text-3xs font-semibold text-muted-foreground" />
            <button
              type="button"
              className="btn-primary mt-6 w-full text-2xs uppercase tracking-widest"
              disabled={submitting || !canSubmit}
              onClick={submit}
            >
              {submitting ? t('processing') : t('pay', { amount: formatInr(total) })}
            </button>
            <p className="mt-4 text-center text-3xs font-bold uppercase tracking-widest text-muted-foreground">
              {t('securePayment')}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-3xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export default function ChadhavaCheckoutPage() {
  return (
    <Suspense fallback={null}>
      <ChadhavaCheckout />
    </Suspense>
  );
}
