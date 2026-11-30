import type { AstroSource } from '@poozari/shared';
import { useTranslations } from 'next-intl';

/**
 * Shown whenever a result came from the sample provider, so nobody plans a
 * ritual around made-up timings.
 */
export function SampleNote({ source }: { source: AstroSource | undefined }) {
  const t = useTranslations('astrology.common');
  if (source !== 'mock') return null;
  return (
    <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-bold">{t('sampleTitle')}</p>
      <p className="mt-1">{t('sampleBody')}</p>
    </div>
  );
}
