'use client';

import { CustomerPanelNav } from '@/components/customer-panel-nav';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { payChadhavaOrder } from '@/lib/chadhava-pay';
import { CHADHAVA_STATUS_TONE } from '@/lib/chadhava-status';
import { api } from '@/lib/client';
import { youtubeEmbedUrl } from '@/lib/video';
import { ChadhavaStatus, formatInr, localized, UserRole, type ChadhavaOrder } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';

function ChadhavaOrderDetail() {
  const t = useTranslations('chadhava.account');
  const ts = useTranslations('chadhava.status');
  const tc = useTranslations('chadhava.checkout');
  const locale = useLocale();
  const { user, ready } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const [order, setOrder] = useState<ChadhavaOrder | null>(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=/account/chadhava/${params.id}`);
    else if (ready && user?.role !== UserRole.CUSTOMER) router.replace('/');
  }, [ready, user, router, params.id]);

  const load = useCallback(() => {
    api
      .getChadhavaOrder(params.id)
      .then(setOrder)
      .catch((e: any) => setError(e.message ?? t('loadFailed')));
  }, [params.id, t]);

  useEffect(() => {
    if (user?.role === UserRole.CUSTOMER) load();
  }, [user, load]);

  async function pay() {
    if (!order) return;
    setError('');
    setPaying(true);
    try {
      await payChadhavaOrder({
        orderId: order.id,
        description: order.event.title,
        prefill: { name: order.devoteeName, contact: order.contactPhone, email: order.contactEmail ?? '' },
        onPaid: () => {
          setPaying(false);
          load();
        },
        onDismiss: () => setPaying(false),
        onError: (message) => {
          setPaying(false);
          setError(message);
        },
      });
    } catch (e: any) {
      setPaying(false);
      setError(e.message ?? tc('errorCheckout'));
    }
  }

  if (!ready || !user || user.role !== UserRole.CUSTOMER) return null;
  if (!order) {
    return <div className="app-container py-16 text-center text-muted-foreground">{error || t('loading')}</div>;
  }

  const unpaid = order.status === ChadhavaStatus.PENDING_PAYMENT;
  const paid = order.status === ChadhavaStatus.CONFIRMED || order.status === ChadhavaStatus.COMPLETED;
  const embed = order.videoUrl ? youtubeEmbedUrl(order.videoUrl) : null;

  return (
    <main className="app-container py-8 sm:py-12">
      <CustomerPanelNav />
      <Link
        href="/account/chadhava"
        className="text-2xs font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-accent"
      >
        ← {t('back')}
      </Link>

      {search.get('paid') === '1' && paid ? (
        <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-emerald-800">
          <div className="font-display text-lg font-bold">{t('paidTitle')}</div>
          <p className="mt-1 text-xs">{t('paidBody')}</p>
        </div>
      ) : null}

      {error ? (
        <p className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">{error}</p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="section-pill">{t('reference', { reference: order.reference })}</span>
          <h1 className="mt-4 font-display text-3xl font-black text-foreground">
            {localized(order.event, 'title', locale)}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {order.event.templeName ? `${order.event.templeName} · ` : ''}
            {t('bookedOn', { date: new Date(order.createdAt).toLocaleDateString('en-IN') })}
          </p>
        </div>
        <span className={`badge ${CHADHAVA_STATUS_TONE[order.status] ?? ''}`}>{ts(order.status)}</span>
      </div>

      {unpaid ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-100 bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-800">{t('awaitingPayment')}</p>
          <button type="button" className="btn-primary text-2xs uppercase tracking-widest" disabled={paying} onClick={pay}>
            {paying ? tc('processing') : `${t('payNow')} · ${formatInr(order.amountInr)}`}
          </button>
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {paid ? (
            order.videoUrl ? (
              <section className="card overflow-hidden bg-white">
                <div className="border-b bg-gray-50/50 px-6 py-4" style={{ borderColor: 'hsl(var(--border) / 0.3)' }}>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">
                    🎥 {t('videoTitle')}
                  </h2>
                </div>
                <div className="p-6">
                  {embed ? (
                    <iframe
                      src={embed}
                      title={t('videoTitle')}
                      className="aspect-video w-full rounded-2xl border"
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      className="w-full rounded-2xl border"
                      controls
                      playsInline
                      preload="metadata"
                      poster={order.thumbnailUrl ?? undefined}
                    >
                      <source src={order.videoUrl} />
                    </video>
                  )}
                </div>
              </section>
            ) : (
              <section className="card bg-white p-6">
                <div className="flex items-center gap-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-xl text-accent shadow-sm">
                    🎥
                  </span>
                  <div>
                    <div className="text-sm font-bold text-foreground">{t('videoPending')}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{t('videoPendingBody')}</div>
                  </div>
                </div>
              </section>
            )
          ) : null}

          <section className="card bg-white p-6">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">{t('items')}</h2>
            <ul className="mt-4 divide-y border-t" style={{ borderColor: 'hsl(var(--border) / 0.5)' }}>
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span className="text-foreground">
                    {localized(item, 'name', locale)}
                    <span className="text-muted-foreground"> · {formatInr(item.priceInr)} × {item.quantity}</span>
                  </span>
                  <span className="font-bold text-accent">{formatInr(item.priceInr * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between border-t pt-4">
              <span className="text-sm font-black text-foreground">{t('totalPaid')}</span>
              <span className="font-display text-xl font-black text-accent">{formatInr(order.amountInr)}</span>
            </div>
          </section>
        </div>

        <aside className="card h-fit bg-white p-6">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">
            {t('sankalpTitle')}
          </h2>
          <dl className="mt-4 space-y-3 text-xs">
            <Row label={t('devotee')} value={order.devoteeName} />
            <Row label={t('gotra')} value={order.gotra} />
            <Row label={t('wish')} value={order.sankalp} />
          </dl>
          <div className="mt-5 space-y-1 border-t pt-4 text-xs text-muted-foreground">
            <div className="font-semibold text-foreground">{order.contactPhone}</div>
            {order.contactEmail ? <div>{order.contactEmail}</div> : null}
          </div>
        </aside>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-foreground">{value || '—'}</dd>
    </div>
  );
}

export default function ChadhavaOrderDetailPage() {
  return (
    <Suspense fallback={null}>
      <ChadhavaOrderDetail />
    </Suspense>
  );
}
