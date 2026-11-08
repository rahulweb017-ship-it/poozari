import { PujaLocationType, type City, type Puja } from '@poozari/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { BrowsePujaList } from '@/components/browse-puja-list';
import { BrowseIntro } from '@/components/browse-ui';
import { Chip } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { space } from '@/theme';

const FILTERS = { locationType: PujaLocationType.TEERTH };

function cityOf(p: Puja): { id: string; name: string } | undefined {
  if (p.city) return { id: p.city.id, name: p.city.name };
  if (p.temple?.city) return { id: p.temple.city.id, name: p.temple.city.name };
  if (p.temple?.cityId) return { id: p.temple.cityId, name: '' };
  return undefined;
}

export default function TeerthScreen() {
  const { t } = useI18n();
  const [pujas, setPujas] = useState<Puja[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [cityId, setCityId] = useState('');

  useEffect(() => {
    api
      .listCities()
      .then(setCities)
      .catch(() => undefined);
  }, []);

  // Only places that actually have a teerth puja get a chip.
  const chips = useMemo(() => {
    const names = new Map(cities.map((c) => [c.id, c.name]));
    const seen = new Map<string, string>();
    for (const p of pujas) {
      const c = cityOf(p);
      const name = c && (names.get(c.id) || c.name);
      if (c && name && !seen.has(c.id)) seen.set(c.id, name);
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [pujas, cities]);

  const filter = useCallback((p: Puja) => !cityId || cityOf(p)?.id === cityId, [cityId]);

  const header = (
    <View style={{ gap: space.md }}>
      <BrowseIntro icon="water" pill={t('browse.teerth.pill')} title={t('browse.teerth.title')} lead={t('browse.teerth.lead')} />
      {chips.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.lg }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg }}
        >
          <Chip label={t('browse.teerth.allPlaces')} icon="apps" active={!cityId} onPress={() => setCityId('')} />
          {chips.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              icon="location-outline"
              active={c.id === cityId}
              onPress={() => setCityId(c.id === cityId ? '' : c.id)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <BrowsePujaList
      filters={FILTERS}
      header={header}
      listTitle={t('browse.teerth.listTitle')}
      filter={filter}
      filtered={Boolean(cityId)}
      onClearFilter={() => setCityId('')}
      onLoaded={setPujas}
      emptyText={t('browse.teerth.empty')}
    />
  );
}
