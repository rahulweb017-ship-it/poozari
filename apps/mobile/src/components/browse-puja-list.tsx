import type { Puja } from '@poozari/shared';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { BrowseSearch, browseStyles } from './browse-ui';
import { PujaCard } from './puja-card';
import { EmptyState, ErrorBox, SectionHeader, SkeletonList, T } from './ui';
import { api, errorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

export type PujaFilters = {
  locationType?: string;
  cityId?: string;
  templeId?: string;
  deityId?: string;
  festivalId?: string;
  benefitId?: string;
  q?: string;
};

/**
 * Filtered puja list with search, count, pull to refresh and loading/empty/error states.
 * `filter` narrows the loaded list in place (e.g. a city chip); `onLoaded` hands the full list
 * to the parent so it can build such chips.
 */
export function BrowsePujaList({
  filters,
  header,
  listTitle,
  filter,
  filtered,
  onClearFilter,
  onLoaded,
  emptyText,
}: {
  filters: PujaFilters;
  header?: React.ReactNode;
  listTitle?: string;
  filter?: (p: Puja) => boolean;
  /** True while a parent filter (like a city chip) is narrowing the list. */
  filtered?: boolean;
  onClearFilter?: () => void;
  onLoaded?: (pujas: Puja[]) => void;
  emptyText?: string;
}) {
  const { t, loc } = useI18n();
  const [pujas, setPujas] = useState<Puja[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const key = JSON.stringify(filters);
  // Kept in refs so a parent re-render (new callback identity, language switch) does not refetch.
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const tRef = useRef(t);
  tRef.current = t;

  const load = useCallback(async () => {
    setError('');
    try {
      const list = (await api.listPujas(JSON.parse(key) as PujaFilters)).filter((p) => p.isActive !== false);
      setPujas(list);
      onLoadedRef.current?.(list);
    } catch (e) {
      setError(errorMessage(e, tRef.current('browse.list.loadError')));
      setPujas((p) => p ?? []);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  const base = useMemo(() => (pujas ?? []).filter((p) => !filter || filter(p)), [pujas, filter]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) =>
      [
        p.title,
        loc(p, 'title'),
        p.summary,
        loc(p, 'summary'),
        p.temple?.name,
        p.city?.name,
        ...(p.deities ?? []).map((d) => d.name),
      ].some((s) => s?.toLowerCase().includes(q)),
    );
  }, [base, query, loc]);

  const n = visible.length;
  const count = query.trim()
    ? t(n === 1 ? 'browse.list.matchOne' : 'browse.list.matchMany', { n, total: base.length })
    : t(n === 1 ? 'browse.list.countOne' : 'browse.list.countMany', { n });

  const searching = Boolean(query.trim()) || Boolean(filtered);

  const listHeader = (
    <View style={browseStyles.header}>
      {header}
      <BrowseSearch value={query} onChange={setQuery} placeholder={t('browse.list.searchPlaceholder')} />
      <ErrorBox message={error} />
      {pujas ? (
        listTitle ? (
          <SectionHeader title={listTitle} subtitle={count} />
        ) : (
          <T variant="caption" style={browseStyles.count}>
            {count}
          </T>
        )
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={pujas ? visible : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: space.lg }} />}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.lg }}>
            <PujaCard puja={item} />
          </View>
        )}
        ListEmptyComponent={
          !pujas ? (
            <SkeletonList count={2} />
          ) : error && !pujas.length ? (
            <EmptyState icon="cloud-offline-outline" title={t('browse.list.loadError')} action={t('common.actions.retry')} onAction={load} />
          ) : searching ? (
            <EmptyState
              icon="search"
              title={t('browse.list.emptyTitle')}
              text={t('browse.list.emptySearchText')}
              action={t('common.actions.clear')}
              onAction={() => {
                setQuery('');
                onClearFilter?.();
              }}
            />
          ) : (
            <EmptyState
              icon="flame-outline"
              title={t('browse.list.emptyTitle')}
              text={emptyText ?? t('browse.list.emptyText')}
              action={t('browse.list.showAll')}
              onAction={() => router.navigate('/(tabs)')}
            />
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
