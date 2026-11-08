import { formatInr, PaymentStatus, ProductOrderStatus, type ProductOrder } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Share, StyleSheet, View } from 'react-native';
import { ProductImage } from '@/components/product-card';
import { ORDER_FLOW, ORDER_STATUS_ICON, ORDER_STATUS_TONE, OrderStatusBadge } from '@/components/shop-ui';
import {
  Button,
  Card,
  Divider,
  ErrorBox,
  InfoRow,
  Ionicons,
  Notice,
  Row,
  Screen,
  Skeleton,
  StickyFooter,
  T,
} from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { t as translate, useI18n } from '@/lib/i18n';
import { formatDate, formatDateTime } from '@/lib/labels';
import { runPayment, useCheckout } from '@/lib/payments';
import { colors, fonts, radius, space } from '@/theme';

const TONE_COLORS: Record<string, [string, string]> = {
  success: [colors.success, colors.successSoft],
  danger: [colors.danger, colors.dangerSoft],
  warning: [colors.warning, colors.warningSoft],
  info: [colors.info, colors.infoSoft],
  accent: [colors.accent, colors.accentSoft],
  muted: [colors.muted, colors.line],
};

export default function OrderDetailScreen() {
  const { id, paid, pending, payError } = useLocalSearchParams<{
    id: string;
    paid?: string;
    pending?: string;
    payError?: string;
  }>();
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const checkout = useCheckout();
  const [order, setOrder] = useState<ProductOrder | null>(null);
  const [loadError, setLoadError] = useState('');
  const [banner, setBanner] = useState<{ tone: 'success' | 'warning' | 'danger'; message: string } | null>(() =>
    paid
      ? { tone: 'success', message: '' }
      : payError
        ? { tone: 'danger', message: payError }
        : pending
          ? { tone: 'warning', message: '' }
          : null,
  );
  const [paying, setPaying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrder(await api.getProductOrder(id));
      setLoadError('');
    } catch (e) {
      setLoadError(errorMessage(e, translate('shop.order.errorLoad')));
    }
  }, [id]);

  // Wait for the stored session so a cold start or deep link does not request without a token.
  useEffect(() => {
    if (ready && user) load();
  }, [load, ready, user]);

  async function pay() {
    if (!order) return;
    setBanner(null);
    setPaying(true);
    try {
      const outcome = await runPayment({
        createOrder: () => api.createProductPaymentOrder(order.id),
        verify: (r) => api.verifyProductPayment(order.id, r),
        open: checkout.open,
        description: order.productName,
        prefill: { name: order.customerName, contact: order.contactPhone, email: order.contactEmail ?? user?.email ?? '' },
      });
      if (outcome === 'paid') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        setBanner({ tone: 'success', message: '' });
        await load();
      } else {
        setBanner({ tone: 'warning', message: '' });
      }
    } catch (e) {
      setBanner({ tone: 'danger', message: errorMessage(e, t('shop.order.payFailed')) });
    } finally {
      setPaying(false);
    }
  }

  if (ready && !user) {
    return <Redirect href={`/login?next=${encodeURIComponent(`/orders/${id}`)}`} />;
  }

  if (!order) {
    return loadError ? (
      <Screen>
        <ErrorBox message={loadError} />
        <Button title={t('common.actions.retry')} variant="secondary" size="md" icon="refresh" onPress={load} />
      </Screen>
    ) : (
      <DetailSkeleton />
    );
  }

  const isPending = order.status === ProductOrderStatus.PENDING_PAYMENT;
  const closed = order.status === ProductOrderStatus.CANCELLED || order.status === ProductOrderStatus.REFUNDED;
  const stepIndex = ORDER_FLOW.indexOf(order.status);
  const [fg, bg] = TONE_COLORS[ORDER_STATUS_TONE[order.status]] ?? TONE_COLORS.muted;
  const paymentPaid = order.paymentStatus === PaymentStatus.PAID;
  const address = [order.addressLine, order.city, order.state, order.pincode].filter(Boolean).join(', ');
  const productSlug = order.product?.slug;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {checkout.element}
      <Screen
        style={isPending ? { paddingBottom: 120 } : undefined}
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
      >
        {banner?.tone === 'success' ? (
          <Card style={styles.successCard}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={26} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3" color={colors.success}>
                {t('shop.order.paidTitle')}
              </T>
              <T variant="caption">{t('shop.order.paidBody')}</T>
            </View>
          </Card>
        ) : banner?.tone === 'warning' ? (
          <Notice tone="warning" message={t('shop.order.pending')} />
        ) : banner?.tone === 'danger' ? (
          <Notice tone="danger" message={banner.message} />
        ) : null}
        {loadError ? <ErrorBox message={loadError} /> : null}

        <Card style={{ gap: space.md }}>
          <View style={styles.statusHead}>
            <View style={[styles.statusIcon, { backgroundColor: bg }]}>
              <Ionicons name={ORDER_STATUS_ICON[order.status]} size={22} color={fg} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h2">{t(`common.orderStatus.${order.status}`)}</T>
              <T variant="caption">{t(`shop.order.hint.${order.status}`)}</T>
            </View>
          </View>
          {!isPending && !closed && stepIndex >= 0 ? (
            <View style={styles.tracker}>
              {ORDER_FLOW.map((s, i) => {
                const done = i <= stepIndex;
                return (
                  <View key={s} style={styles.trackStep}>
                    <View style={styles.trackLineRow}>
                      <View style={[styles.trackLine, i === 0 && { opacity: 0 }, done && { backgroundColor: colors.success }]} />
                      <View style={[styles.trackDot, done && { backgroundColor: colors.success, borderColor: colors.success }]}>
                        {done ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
                      </View>
                      <View
                        style={[
                          styles.trackLine,
                          i === ORDER_FLOW.length - 1 && { opacity: 0 },
                          i < stepIndex && { backgroundColor: colors.success },
                        ]}
                      />
                    </View>
                    <T
                      variant="caption"
                      center
                      numberOfLines={2}
                      color={done ? colors.foreground : colors.muted}
                      style={{ fontSize: 11, fontFamily: i === stepIndex ? fonts.bold : fonts.medium }}
                    >
                      {t(`common.orderStatus.${s}`)}
                    </T>
                  </View>
                );
              })}
            </View>
          ) : null}
          <Divider />
          <View style={styles.refRow}>
            <View style={{ flex: 1 }}>
              <T variant="label">{t('shop.order.reference')}</T>
              <T variant="bodyStrong" selectable>
                {order.reference}
              </T>
            </View>
            <Pressable
              hitSlop={8}
              style={styles.shareBtn}
              onPress={() =>
                Share.share({ message: `Poozari order ${order.reference}: ${order.productName}` }).catch(() => undefined)
              }
            >
              <Ionicons name="share-social-outline" size={16} color={colors.accent} />
              <T variant="caption" color={colors.accent} style={{ fontFamily: fonts.bold }}>
                {t('common.actions.share')}
              </T>
            </Pressable>
          </View>
        </Card>

        <Card>
          <T variant="h2">{t('shop.order.items')}</T>
          <Pressable
            disabled={!productSlug}
            onPress={() => productSlug && router.push(`/product/${productSlug}`)}
            style={styles.item}
          >
            <ProductImage uri={order.productImageUrl ?? order.product?.imageUrl} style={styles.thumb} width={68} />
            <View style={{ flex: 1, gap: 3 }}>
              <T variant="h3" numberOfLines={2}>
                {order.productName}
              </T>
              <T variant="caption">
                {t('shop.checkout.unitTimesQty', { price: formatInr(order.unitPriceInr), quantity: order.quantity })}
              </T>
              {productSlug ? (
                <T variant="caption" color={colors.accent} style={{ fontFamily: fonts.bold }}>
                  {t('shop.order.viewProduct')}
                </T>
              ) : null}
            </View>
            <T variant="bodyStrong">{formatInr(order.unitPriceInr * order.quantity)}</T>
          </Pressable>
          <Divider style={{ marginVertical: 4 }} />
          <View style={styles.freeRow}>
            <T variant="body" style={{ flex: 1 }}>
              {t('shop.order.delivery')}
            </T>
            <T variant="bodyStrong" color={colors.success}>
              {t('shop.order.free')}
            </T>
          </View>
          <Row
            label={paymentPaid ? t('shop.order.totalPaid') : t('shop.order.total')}
            value={formatInr(order.totalAmountInr)}
            strong
          />
        </Card>

        <Card>
          <T variant="h2">{t('shop.order.deliveryAddress')}</T>
          <InfoRow icon="location-outline" label={t('shop.order.deliveryAddress')} value={address} />
          <InfoRow icon="person-outline" label={t('shop.order.name')} value={order.customerName} />
          <InfoRow icon="call-outline" label={t('shop.order.phone')} value={order.contactPhone} />
          <InfoRow icon="mail-outline" label={t('shop.order.email')} value={order.contactEmail} />
        </Card>

        <Card>
          <T variant="h2">{t('shop.order.payment')}</T>
          <InfoRow icon="time-outline" label={t('shop.order.orderedOn')} value={formatDateTime(order.createdAt) || formatDate(order.createdAt)} />
          <View style={styles.payState}>
            <Ionicons
              name={paymentPaid ? 'checkmark-circle' : order.paymentStatus === PaymentStatus.FAILED ? 'close-circle' : 'time-outline'}
              size={18}
              color={paymentPaid ? colors.success : order.paymentStatus === PaymentStatus.FAILED ? colors.danger : colors.warning}
            />
            <View style={{ flex: 1 }}>
              <T variant="caption">{t('shop.order.paymentStatus')}</T>
              <T variant="bodyStrong">{t(`shop.order.paymentState.${order.paymentStatus}`)}</T>
            </View>
            <OrderStatusBadge status={order.status} />
          </View>
        </Card>
      </Screen>

      {isPending ? (
        <StickyFooter>
          <View style={{ flex: 1 }}>
            <T variant="caption">{t('shop.order.amountDue')}</T>
            <T variant="price" style={{ fontSize: 20 }}>
              {formatInr(order.totalAmountInr)}
            </T>
          </View>
          <Button title={t('shop.order.payNow')} icon="lock-closed" loading={paying} onPress={pay} style={{ flex: 1.3 }} />
        </StickyFooter>
      ) : null}
    </View>
  );
}

function DetailSkeleton() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: space.lg, gap: space.lg }}>
      <Skeleton height={160} radius={radius.lg} />
      <Skeleton height={180} radius={radius.lg} />
      <Skeleton height={140} radius={radius.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  successCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.successSoft },
  successIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  statusIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  tracker: { flexDirection: 'row', marginTop: 4 },
  trackStep: { flex: 1, alignItems: 'center', gap: 6 },
  trackLineRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  trackLine: { flex: 1, height: 2, backgroundColor: colors.line },
  trackDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 4 },
  thumb: { width: 68, height: 68, borderRadius: radius.md },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  payState: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
});
