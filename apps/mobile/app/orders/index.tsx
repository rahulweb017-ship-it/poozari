import Ionicons from '@expo/vector-icons/Ionicons';
import { formatInr, type ProductOrder } from '@poozari/shared';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { ProductImage } from '@/components/product-card';
import { OrderStatusBadge } from '@/components/shop-ui';
import { EmptyState, ErrorBox, SkeletonList, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { t as translate, useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, radius, shadow, space } from '@/theme';

export default function OrdersScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const [orders, setOrders] = useState<ProductOrder[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setOrders(await api.myProductOrders());
    } catch (e) {
      setError(errorMessage(e, translate('shop.orders.errorLoad')));
      setOrders((o) => o ?? []);
    }
  }, []);

  // Reload on focus so a payment made on the detail screen shows up on return.
  useFocusEffect(
    useCallback(() => {
      if (ready && user) load();
    }, [load, ready, user]),
  );

  const sorted = useMemo(
    () => [...(orders ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders],
  );

  if (ready && !user) {
    return <Redirect href={`/login?next=${encodeURIComponent('/orders')}`} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={orders ? sorted : []}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 40, gap: space.md, flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: 4 }}>
            <T variant="body">{t('shop.orders.lead')}</T>
            <ErrorBox message={error} />
          </View>
        }
        renderItem={({ item }) => <OrderRow order={item} />}
        ListEmptyComponent={
          orders ? (
            error ? undefined : (
              <EmptyState
                icon="bag-handle-outline"
                title={t('shop.orders.emptyTitle')}
                text={t('shop.orders.emptyText')}
                action={t('shop.orders.browse')}
                onAction={() => router.replace('/(tabs)/shop')}
              />
            )
          ) : (
            <View style={{ marginHorizontal: -space.lg }}>
              <SkeletonList count={3} image={false} />
            </View>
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
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function OrderRow({ order }: { order: ProductOrder }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push(`/orders/${order.id}`)}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <ProductImage uri={order.productImageUrl ?? order.product?.imageUrl} style={styles.thumb} width={76} />
      <View style={{ flex: 1, gap: 3 }}>
        <T variant="h3" numberOfLines={2}>
          {order.productName}
        </T>
        <T variant="caption" numberOfLines={1}>
          {order.reference} · {t('shop.orders.qty', { quantity: order.quantity })}
        </T>
        <View style={styles.meta}>
          <Ionicons name="calendar-outline" size={13} color={colors.muted} />
          <T variant="caption">{formatDate(order.createdAt)}</T>
        </View>
        <View style={styles.foot}>
          <OrderStatusBadge status={order.status} />
          <T variant="price">{formatInr(order.totalAmountInr)}</T>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    ...shadow.card,
  },
  thumb: { width: 76, height: 76, borderRadius: radius.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
});
