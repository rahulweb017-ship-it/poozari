import type { NamedEntity } from '@poozari/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { BrowseGridSkeleton, BrowseIntro, BrowseSearch, BrowseTile, browseStyles } from '@/components/browse-ui';
import { EmptyState, ErrorBox, T, type IconName } from '@/components/ui';
import type { MessageKey } from '@/i18n';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

type Kind = 'deity' | 'festival' | 'benefit';

const KINDS: Record<
  Kind,
  {
    load: () => Promise<NamedEntity[]>;
    param: 'deityId' | 'festivalId' | 'benefitId';
    screen: MessageKey;
    pill: MessageKey;
    title: MessageKey;
    lead: MessageKey;
    icon: IconName;
  }
> = {
  deity: {
    load: () => api.listDeities(),
    param: 'deityId',
    screen: 'common.screens.deities',
    pill: 'browse.catalogue.deityPill',
    title: 'browse.catalogue.deityTitle',
    lead: 'browse.catalogue.deityLead',
    icon: 'sunny',
  },
  festival: {
    load: () => api.listFestivals(),
    param: 'festivalId',
    screen: 'common.screens.festivals',
    pill: 'browse.catalogue.festivalPill',
    title: 'browse.catalogue.festivalTitle',
    lead: 'browse.catalogue.festivalLead',
    icon: 'sparkles',
  },
  benefit: {
    load: () => api.listBenefits(),
    param: 'benefitId',
    screen: 'common.screens.benefits',
    pill: 'browse.catalogue.benefitPill',
    title: 'browse.catalogue.benefitTitle',
    lead: 'browse.catalogue.benefitLead',
    icon: 'heart',
  },
};

function isKind(v: unknown): v is Kind {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(KINDS, v);
}

export default function CatalogueScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const { t } = useI18n();

  if (!isKind(kind)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: t('common.screens.pujas') }} />
        <EmptyState
          icon="compass-outline"
          title={t('browse.catalogue.unknownTitle')}
          text={t('browse.catalogue.unknownText')}
          action={t('browse.list.showAll')}
          onAction={() => router.navigate('/(tabs)')}
        />
      </View>
    );
  }
  return <CatalogueList kind={kind} key={kind} />;
}

function CatalogueList({ kind }: { kind: Kind }) {
  const { t } = useI18n();
  const config = KINDS[kind];
  const [items, setItems] = useState<NamedEntity[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await KINDS[kind].load();
      setItems([...list].sort((a, b) => a.name.localeCompare(b.name)));
    } catch (e) {
      setError(e);
      setItems((v) => v ?? []);
    }
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items ?? [];
    if (!q) return list;
    return list.filter((it) => it.name.toLowerCase().includes(q) || it.description?.toLowerCase().includes(q));
  }, [items, query]);

  const n = visible.length;

  const header = (
    <View style={browseStyles.header}>
      <BrowseIntro icon={config.icon} pill={t(config.pill)} title={t(config.title)} lead={t(config.lead)} />
      <BrowseSearch value={query} onChange={setQuery} placeholder={t('browse.catalogue.searchPlaceholder')} />
      <ErrorBox message={error ? errorMessage(error, t('browse.catalogue.loadError')) : ''} />
      {items && items.length ? (
        <T variant="caption" style={browseStyles.count}>
          {t(n === 1 ? 'browse.catalogue.countOne' : 'browse.catalogue.countMany', { n })}
        </T>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t(config.screen) }} />
      <FlatList
        data={items ? visible : []}
        keyExtractor={(it) => it.id}
        numColumns={2}
        columnWrapperStyle={browseStyles.gridRow}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        renderItem={({ item }) => (
          <BrowseTile
            imageUrl={absoluteUrl(item.imageUrl)}
            icon={config.icon}
            title={item.name}
            description={item.description}
            cta={t('browse.catalogue.view')}
            onPress={() => router.push({ pathname: '/pujas', params: { [config.param]: item.id, title: item.name } })}
          />
        )}
        ListEmptyComponent={
          !items ? (
            <BrowseGridSkeleton />
          ) : error && !items.length ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('browse.catalogue.loadError')}
              action={t('common.actions.retry')}
              onAction={load}
            />
          ) : query.trim() ? (
            <EmptyState
              icon="search"
              title={t('browse.catalogue.emptySearch')}
              text={t('browse.catalogue.emptySearchText')}
              action={t('common.actions.clear')}
              onAction={() => setQuery('')}
            />
          ) : (
            <EmptyState icon={config.icon} title={t('browse.catalogue.empty')} />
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
