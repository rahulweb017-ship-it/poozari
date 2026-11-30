import { MatchTool } from '@/components/astrology/match-tool';
import { PageHeader } from '@/components/page-header';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type Props = { params: { locale: string } };

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'astrology.matching' });
  return { title: `${t('metaTitle')} — poozari.com`, description: t('metaDescription') };
}

export default async function KundliMatchingPage({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations('astrology.matching');
  return (
    <div>
      <PageHeader eyebrow={t('pill')} title={t('title')} lead={t('lead')} />
      <section className="section--compact">
        <div className="app-container">
          <MatchTool />
        </div>
      </section>
    </div>
  );
}
