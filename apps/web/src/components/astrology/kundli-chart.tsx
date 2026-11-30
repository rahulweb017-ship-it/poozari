'use client';

import { api } from '@/lib/client';
import { CHART_STYLES, CHART_TYPES, type AstroLang, type BirthInput, type ChartStyle, type ChartType } from '@poozari/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

/** UTF-8 safe base64 for a data URI. */
function toBase64(svg: string) {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

/**
 * Lagna / navamsa / moon chart in North or South Indian style.
 *
 * The SVG is shown through <img>, where a browser never runs scripts or
 * loads external resources, on top of the API's own sanitising.
 */
export function KundliChart({ birth, lang }: { birth: BirthInput; lang: AstroLang }) {
  const t = useTranslations('astrology.kundli');
  const [chartType, setChartType] = useState<ChartType>('lagna');
  const [style, setStyle] = useState<ChartStyle>('north');
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState('');
  const birthKey = JSON.stringify(birth);

  useEffect(() => {
    let cancelled = false;
    setSvg(null);
    setError('');
    api
      .kundliChart({ birth, chartType, style, lang })
      .then((c) => !cancelled && setSvg(c.svg))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthKey, chartType, style, lang]);

  const tab = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-2xs font-bold uppercase tracking-wider ${active ? 'bg-accent text-white' : 'bg-white text-gray-500 hover:text-accent'}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label={t('charts')}>
          {CHART_TYPES.map((c) => (
            <button key={c} type="button" className={tab(c === chartType)} aria-pressed={c === chartType} onClick={() => setChartType(c)}>
              {t(`chartTypes.${c}`)}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group">
          {CHART_STYLES.map((s) => (
            <button key={s} type="button" className={tab(s === style)} aria-pressed={s === style} onClick={() => setStyle(s)}>
              {t(`styles.${s}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-5 flex aspect-square w-full max-w-sm items-center justify-center rounded-2xl bg-white p-2">
        {svg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:image/svg+xml;base64,${toBase64(svg)}`}
            alt={t('chartAlt', { type: t(`chartTypes.${chartType}`), style: t(`styles.${style}`) })}
            className="h-full w-full object-contain"
          />
        ) : error ? (
          <p role="alert" className="text-sm text-red-700">{error}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t('chartLoading')}</p>
        )}
      </div>
    </div>
  );
}
