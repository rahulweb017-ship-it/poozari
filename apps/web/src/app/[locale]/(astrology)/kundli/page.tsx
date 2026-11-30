import { KundliTool } from '@/components/astrology/kundli-tool';
import { PageHeader } from '@/components/page-header';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type Props = { params: { locale: string } };

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'astrology.kundli' });
  return { title: `${t('metaTitle')} — poozari.com`, description: t('metaDescription') };
}

export default async function KundliPage({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('astrology.kundli');
  return (
    <div>
      <PageHeader eyebrow={t('pill')} title={t('title')} lead={t('lead')} />
      <section className="section--compact">
        <div className="app-container">
          {/* The tool reads ?profile= from the URL. */}
          <Suspense>
            <KundliTool />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
