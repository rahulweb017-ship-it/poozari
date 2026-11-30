'use client';

import { CustomerPanelNav } from '@/components/customer-panel-nav';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { CHADHAVA_STATUS_TONE } from '@/lib/chadhava-status';
import { api } from '@/lib/client';
import { formatInr, localized, UserRole, type ChadhavaOrder } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

export default function MyChadhavaPage() {
  const t = useTranslations('chadhava.account');
  const ts = useTranslations('chadhava.status');
  const locale = useLocale();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<ChadhavaOrder[] | null>(null);

  useEffect(() => {
    if (ready && !user) router.replace('/login?next=/account/chadhava');
    else if (ready && user?.role !== UserRole.CUSTOMER) router.replace('/');
  }, [ready, user, router]);

  useEffect(() => {
    if (user?.role === UserRole.CUSTOMER) {
      api.myChadhavaOrders().then(setOrders).catch(() => setOrders([]));
    }
  }, [user]);

  if (!ready || !user || user.role !== UserRole.CUSTOMER) return null;

  return (
    <main className="app-container py-8 sm:py-12">
      <CustomerPanelNav />
      <h1 className="font-display text-2xl font-black uppercase tracking-wider text-accent">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t('lead')}</p>

      {orders === null ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-white" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="card mt-8 bg-white p-12 text-center">
          <div className="text-5xl">🪔</div>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">{t('emptyTitle')}</h2>
          <Link href="/chadhava" className="btn-primary mt-6 inline-flex">
            {t('browse')}
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/chadhava/${order.id}`}
              className="card group flex items-center gap-5 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-accent-soft">
                {order.event.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={order.event.imageUrl} alt="" className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-base font-bold text-foreground group-hover:text-accent">
                  {localized(order.event, 'title', locale)}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {order.reference} · {new Date(order.createdAt).toLocaleDateString('en-IN')}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {order.items.map((i) => `${localized(i, 'name', locale)} × ${i.quantity}`).join(', ')}
                </p>
              </div>
              <div className="text-right">
                <div className="font-black text-accent">{formatInr(order.amountInr)}</div>
                <span className={`badge mt-2 ${CHADHAVA_STATUS_TONE[order.status] ?? ''}`}>{ts(order.status)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
