import Ionicons from '@expo/vector-icons/Ionicons';
import type { Product } from '@poozari/shared';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { ProductCard } from '@/components/product-card';
import { Button, Chip, EmptyState, ErrorBox, GradientHeader, IconButton, SectionHeader, Skeleton } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { t as translate, useI18n } from '@/lib/i18n';
import { colors, fonts, radius, shadow, space } from '@/theme';

export default function ShopScreen() {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const cardWidth = (width - space.lg * 2 - space.md) / 2;
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await api.listProducts();
      setProducts(list.filter((p) => p.isActive !== false));
    } catch (e) {
      setError(errorMessage(e, translate('shop.list.errorLoad')));
      setProducts((p) => p ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(
    () =>
      Array.from(new Set((products ?? []).map((p) => p.category?.trim()).filter((c): c is string => Boolean(c)))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [products],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter(
      (p) =>
        (!category || p.category?.trim() === category) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)),
    );
  }, [products, query, category]);

  const searching = Boolean(query.trim() || category);
  const reset = () => {
    setQuery('');
    setCategory('');
  };

  const header = (
    <View>
      <GradientHeader>
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('shop.list.title')}</Text>
            <Text style={styles.subtitle}>{t('shop.list.subtitle')}</Text>
          </View>
          <IconButton
            icon="receipt-outline"
            color="#fff"
            background="rgba(255,255,255,0.18)"
            onPress={() => router.push('/orders')}
          />
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={19} color={colors.muted} />
          <TextInput
            placeholder={t('shop.list.search')}
            placeholderTextColor={colors.placeholder}
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color={colors.placeholder} />
            </Pressable>
          ) : null}
        </View>
      </GradientHeader>

      {categories.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg, paddingTop: space.lg }}
        >
          <Chip label={t('shop.list.all')} icon="apps" active={!category} onPress={() => setCategory('')} />
          {categories.map((c) => (
            <Chip key={c} label={c} active={c === category} onPress={() => setCategory(c === category ? '' : c)} />
          ))}
        </ScrollView>
      ) : null}

      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.lg }}>
        <ErrorBox message={error} />
        {error && products?.length === 0 ? (
          <Button title={t('common.actions.retry')} variant="secondary" size="md" icon="refresh" onPress={load} />
        ) : null}
        {products && products.length > 0 ? (
          <SectionHeader
            title={
              searching
                ? visible.length === 1
                  ? t('shop.list.resultOne')
                  : t('shop.list.resultMany', { n: visible.length })
                : t('shop.list.products')
            }
            subtitle={searching ? undefined : t('shop.list.productsSubtitle')}
            action={searching ? t('common.actions.clear') : t('shop.list.myOrders')}
            onAction={searching ? reset : () => router.push('/orders')}
          />
        ) : null}
      </View>
      <View style={{ height: space.md }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={products ? visible : []}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={{ gap: space.md, paddingHorizontal: space.lg }}
        contentContainerStyle={{ paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        renderItem={({ item }) => (
          // Fixed width so a lone last card does not stretch across the row.
          <View style={{ width: cardWidth }}>
            <ProductCard product={item} />
          </View>
        )}
        ListEmptyComponent={
          products ? (
            error ? undefined : products.length === 0 ? (
              <EmptyState icon="basket-outline" title={t('shop.list.emptyTitle')} text={t('shop.list.emptyBody')} />
            ) : (
              <EmptyState
                icon="search"
                title={t('shop.list.noResultsTitle')}
                text={t('shop.list.noResultsText')}
                action={t('shop.list.showAll')}
                onAction={reset}
              />
            )
          ) : (
            <GridSkeleton />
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
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function GridSkeleton() {
  return (
    <View style={styles.skeletonGrid}>
      {Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={styles.skeletonCard}>
          <Skeleton height={150} radius={0} />
          <View style={{ padding: 12, gap: 8 }}>
            <Skeleton width="45%" height={10} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="70%" height={10} />
            <Skeleton width="40%" height={16} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: space.md },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: '#fff' },
  subtitle: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: 'rgba(255,255,255,0.88)', marginTop: 4 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    marginTop: space.lg,
    ...shadow.raised,
  },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.foreground, paddingVertical: 13 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: space.lg },
  skeletonCard: {
    width: '47.5%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.card,
  },
});
