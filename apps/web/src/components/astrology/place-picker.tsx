'use client';

import { isValidTimeZone, searchPlaces, type GeoPlace, type Place } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface PickedPlace extends GeoPlace {
  /** Set when the place came from the list. */
  slug?: string;
}

function label(p: Place, locale: string) {
  return `${locale === 'hi' ? p.nameHi : p.name}, ${p.region}`;
}

/**
 * Search-as-you-type city picker, with a fallback to coordinates entered by
 * hand for places that aren't listed. Keyboard: arrows move, Enter picks,
 * Escape closes.
 */
export function PlacePicker({
  value,
  onChange,
  label: fieldLabel,
  required,
}: {
  value: PickedPlace | null;
  onChange: (place: PickedPlace) => void;
  label?: string;
  required?: boolean;
}) {
  const t = useTranslations('astrology.place');
  const locale = useLocale();
  const listId = useId();
  const [query, setQuery] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [manual, setManual] = useState(false);
  const [coords, setCoords] = useState({ lat: '', lng: '', tz: 'Asia/Kolkata' });
  const [manualError, setManualError] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.name ?? '');
  }, [value?.name]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const results = useMemo(() => searchPlaces(query, 8), [query]);

  const choose = (p: Place) => {
    onChange({ slug: p.slug, name: label(p, locale), lat: p.lat, lng: p.lng, tz: p.tz });
    setQuery(label(p, locale));
    setOpen(false);
  };

  const useCoords = () => {
    const lat = Number(coords.lat);
    const lng = Number(coords.lng);
    if (!coords.lat || !coords.lng || Number.isNaN(lat) || Number.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setManualError(`${t('lat')} / ${t('lng')}`);
      return;
    }
    if (!isValidTimeZone(coords.tz.trim())) {
      setManualError(t('tzHint'));
      return;
    }
    setManualError('');
    const name = t('manualName', { lat: lat.toFixed(2), lng: lng.toFixed(2) });
    onChange({ name, lat, lng, tz: coords.tz.trim() });
    setQuery(name);
    setManual(false);
  };

  return (
    <div ref={box} className="relative">
      {fieldLabel ? (
        <label className="label" htmlFor={`${listId}-input`}>
          {fieldLabel}
          {required ? <span className="ml-0.5 text-accent">*</span> : null}
        </label>
      ) : null}
      <input
        id={`${listId}-input`}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${listId}-${results[active].slug}` : undefined}
        autoComplete="off"
        placeholder={t('search')}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter' && open && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-2xl border bg-white py-1 shadow-lg"
          style={{ borderColor: 'hsl(var(--border) / 0.6)' }}
        >
          {results.length ? (
            results.map((p, i) => (
              <li
                key={p.slug}
                id={`${listId}-${p.slug}`}
                role="option"
                aria-selected={i === active}
                className={`cursor-pointer px-4 py-2 text-sm ${i === active ? 'bg-accent-soft text-accent' : 'text-foreground'}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(p);
                }}
              >
                {label(p, locale)}
              </li>
            ))
          ) : (
            <li className="px-4 py-2 text-sm text-muted-foreground">{t('noMatch')}</li>
          )}
        </ul>
      ) : null}

      <button
        type="button"
        className="mt-2 text-2xs font-bold uppercase tracking-wider text-accent hover:underline"
        onClick={() => setManual((m) => !m)}
        aria-expanded={manual}
      >
        {manual ? t('hideManual') : t('manual')}
      </button>
      {manual ? (
        <div className="mt-2 grid gap-3 rounded-2xl bg-accent-soft p-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor={`${listId}-lat`}>{t('lat')}</label>
            <input id={`${listId}-lat`} className="input" inputMode="decimal" value={coords.lat} onChange={(e) => setCoords({ ...coords, lat: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor={`${listId}-lng`}>{t('lng')}</label>
            <input id={`${listId}-lng`} className="input" inputMode="decimal" value={coords.lng} onChange={(e) => setCoords({ ...coords, lng: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor={`${listId}-tz`}>{t('tz')}</label>
            <input id={`${listId}-tz`} className="input" value={coords.tz} onChange={(e) => setCoords({ ...coords, tz: e.target.value })} />
          </div>
          {manualError ? <p role="alert" className="text-xs font-semibold text-red-700 sm:col-span-3">{manualError}</p> : null}
          <button type="button" className="btn-outline sm:col-span-3" onClick={useCoords}>
            {t('use')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
