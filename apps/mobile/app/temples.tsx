import type { City, Temple } from '@poozari/shared';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { BrowseGridSkeleton, BrowseIntro, BrowseSearch, BrowseTile, browseStyles } from '@/components/browse-ui';
import { EmptyState, ErrorBox, T } from '@/components/ui';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

export default function TemplesScreen() {
  const { t } = useI18n();
  const [temples, setTemples] = useState<Temple[] | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, cityList] = await Promise.all([api.listTemples(), api.listCities().catch(() => [] as City[])]);
      setTemples(list);
      setCities(cityList);
    } catch (e) {
      setError(e);
      setTemples((v) => v ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const placeOf = useMemo(() => {
    const byId = new Map(cities.map((c) => [c.id, c]));
    return (temple: Temple) => {
      const city = temple.city ?? byId.get(temple.cityId);
      const parts = [city?.name, temple.state ?? city?.state].filter((s): s is string => Boolean(s));
      return [...new Set(parts)].join(', ');
    };
  }, [cities]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = temples ?? [];
    if (!q) return list;
    return list.filter((tp) => tp.name.toLowerCase().includes(q) || placeOf(tp).toLowerCase().includes(q));
  }, [temples, query, placeOf]);

  const n = visible.length;

  const header = (
    <View style={browseStyles.header}>
      <BrowseIntro icon="business" pill={t('browse.temples.pill')} title={t('browse.temples.title')} lead={t('browse.temples.lead')} />
      <BrowseSearch value={query} onChange={setQuery} placeholder={t('browse.temples.searchPlaceholder')} />
      <ErrorBox message={error ? errorMessage(error, t('browse.temples.loadError')) : ''} />
      {temples && temples.length ? (
        <T variant="caption" style={browseStyles.count}>
          {t(n === 1 ? 'browse.temples.countOne' : 'browse.temples.countMany', { n })}
        </T>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={temples ? visible : []}
        keyExtractor={(tp) => tp.id}
        numColumns={2}
        columnWrapperStyle={browseStyles.gridRow}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        renderItem={({ item }) => (
          <BrowseTile
            imageUrl={absoluteUrl(item.imageUrl)}
            icon="business"
            title={item.name}
            subtitle={placeOf(item) || undefined}
            description={item.description}
            cta={t('browse.temples.viewPujas')}
            onPress={() => router.push({ pathname: '/pujas', params: { templeId: item.id, title: item.name } })}
          />
        )}
        ListEmptyComponent={
          !temples ? (
            <BrowseGridSkeleton />
          ) : error && !temples.length ? (
            <EmptyState icon="cloud-offline-outline" title={t('browse.temples.loadError')} action={t('common.actions.retry')} onAction={load} />
          ) : query.trim() ? (
            <EmptyState
              icon="search"
              title={t('browse.temples.emptySearch')}
              text={t('browse.temples.emptySearchText')}
              action={t('common.actions.clear')}
              onAction={() => setQuery('')}
            />
          ) : (
            <EmptyState icon="business-outline" title={t('browse.temples.empty')} />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            colors={[colors.accent]}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}
