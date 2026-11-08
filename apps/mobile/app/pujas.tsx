import { Stack, useLocalSearchParams } from 'expo-router';
import { BrowsePujaList, type PujaFilters } from '@/components/browse-puja-list';
import { useI18n } from '@/lib/i18n';

type Params = PujaFilters & { title?: string };

const FILTER_KEYS = ['locationType', 'cityId', 'templeId', 'deityId', 'festivalId', 'benefitId', 'q'] as const;

/** Generic filtered puja list that temples, catalogue and other sections link into. */
export default function PujasScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<Params>();

  // BrowsePujaList refetches by value, so a fresh object each render is fine.
  const filters: PujaFilters = {};
  for (const k of FILTER_KEYS) {
    const v = params[k];
    if (typeof v === 'string' && v) filters[k] = v;
  }

  const title = typeof params.title === 'string' && params.title ? params.title : t('common.screens.pujas');

  return (
    <>
      <Stack.Screen options={{ title }} />
      <BrowsePujaList filters={filters} />
    </>
  );
}
