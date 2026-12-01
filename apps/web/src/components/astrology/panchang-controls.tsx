'use client';

import { usePathname, useRouter } from '@/i18n/navigation';
import { addDays, todayIn } from '@poozari/shared';
import { useTranslations } from 'next-intl';
import { PlacePicker, type PickedPlace } from './place-picker';

/**
 * Place and date controls for the daily panchang. State lives in the URL
 * (?date=&place= or ?lat=&lng=&tz=), so every view can be linked and cached.
 */
export function PanchangControls({ date, place }: { date: string; place: PickedPlace }) {
  const t = useTranslations('astrology.common');
  const tp = useTranslations('astrology.panchang');
  const router = useRouter();
  const pathname = usePathname();
  const today = todayIn(place.tz);

  const go = (next: { date?: string; place?: PickedPlace }) => {
    const p = next.place ?? place;
    const params = new URLSearchParams();
    params.set('date', next.date ?? date);
    if (p.slug) params.set('place', p.slug);
    else {
      params.set('lat', String(p.lat));
      params.set('lng', String(p.lng));
      params.set('tz', p.tz);
      params.set('name', p.name);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-2xs font-bold uppercase tracking-wider ${active ? 'bg-accent text-white' : 'bg-white text-gray-600 hover:text-accent'}`;

  return (
    <div className="grid gap-4 rounded-3xl bg-white p-5 shadow-sm md:grid-cols-[1fr_auto] md:items-end">
      <PlacePicker label={t('place')} value={place} onChange={(p) => go({ place: p })} />
      <div>
        <span className="label">{t('date')}</span>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={chip(false)} onClick={() => go({ date: addDays(date, -1) })} aria-label={t('previous')}>
            ‹
          </button>
          <button type="button" className={chip(date === today)} aria-pressed={date === today} onClick={() => go({ date: today })}>
            {t('today')}
          </button>
          <button
            type="button"
            className={chip(date === addDays(today, 1))}
            aria-pressed={date === addDays(today, 1)}
            onClick={() => go({ date: addDays(today, 1) })}
          >
            {t('tomorrow')}
          </button>
          <button type="button" className={chip(false)} onClick={() => go({ date: addDays(date, 1) })} aria-label={t('next')}>
            ›
          </button>
          <input
            type="date"
            className="input w-auto"
            aria-label={tp('pickDate')}
            value={date}
            min={addDays(today, -366)}
            max={addDays(today, 366)}
            onChange={(e) => e.target.value && go({ date: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
