'use client';

import { useRouter } from '@/i18n/navigation';
import { encodeSelection, type Selection } from '@/lib/chadhava-selection';
import { Price } from '@/lib/currency';
import { localized, type ChadhavaEvent } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

/** Item cards with +/- steppers, and a sticky bar with the running total. */
export function ChadhavaItemSelector({ event }: { event: ChadhavaEvent }) {
  const t = useTranslations('chadhava');
  const locale = useLocale();
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>({});

  const { count, total } = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of event.items) {
      const quantity = selection[item.id] ?? 0;
      count += quantity;
      total += quantity * item.priceInr;
    }
    return { count, total };
  }, [event.items, selection]);

  function change(id: string, delta: number, max: number) {
    setSelection((current) => {
      const next = Math.max(0, Math.min(max, (current[id] ?? 0) + delta));
      return { ...current, [id]: next };
    });
  }

  function proceed() {
    router.push(`/checkout/chadhava/${event.slug}?items=${encodeSelection(selection)}`);
  }

  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {event.items.map((item) => {
          const name = localized(item, 'name', locale);
          const quantity = selection[item.id] ?? 0;
          return (
            <li
              key={item.id}
              className={`card flex gap-4 bg-white p-4 transition-shadow ${
                quantity ? 'ring-2 ring-accent/40' : ''
              }`}
            >
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent-soft text-3xl">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span aria-hidden="true">🌼</span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="font-display text-sm font-bold text-foreground">{name}</h3>
                {item.description ? (
                  <p className="mt-1 line-clamp-2 text-3xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                ) : null}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <div>
                    <div className="text-sm font-black text-accent">
                      <Price amountInr={item.priceInr} />
                    </div>
                    {item.maxQuantity > 1 ? (
                      <div className="text-3xs text-muted-foreground">
                        {t('upTo', { max: item.maxQuantity })}
                      </div>
                    ) : null}
                  </div>
                  {quantity ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="flex h-8 w-8 items-center justify-center rounded-full border text-base font-bold text-accent hover:bg-accent-soft"
                        aria-label={t('decrease', { name })}
                        onClick={() => change(item.id, -1, item.maxQuantity)}
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-sm font-black" aria-live="polite">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        className="flex h-8 w-8 items-center justify-center rounded-full border text-base font-bold text-accent hover:bg-accent-soft disabled:opacity-30"
                        aria-label={t('increase', { name })}
                        disabled={quantity >= item.maxQuantity}
                        onClick={() => change(item.id, 1, item.maxQuantity)}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline px-4 py-1.5 text-3xs uppercase tracking-wider"
                      onClick={() => change(item.id, 1, item.maxQuantity)}
                    >
                      {t('add')}
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-4 z-30 mt-6">
        <div className="elevated-card flex flex-wrap items-center justify-between gap-4 bg-white p-4 sm:px-6">
          <div>
            <div className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">
              {t('selected', { count })}
            </div>
            <div className="mt-0.5 font-display text-xl font-black text-accent">
              {t('total')}: <Price amountInr={total} />
            </div>
          </div>
          <button
            type="button"
            className="btn-primary text-2xs uppercase tracking-widest"
            disabled={count === 0}
            onClick={proceed}
          >
            {t('continue')}
          </button>
        </div>
      </div>
    </div>
  );
}
