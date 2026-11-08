import { ProductOrderStatus, type PaymentStatus } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Ionicons, type IconName } from './ui';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius } from '@/theme';

/** Products with this many or fewer units show an "Only N left" badge. */
export const LOW_STOCK = 5;
/** The API accepts at most this many units in one order. */
export const MAX_PER_ORDER = 10;

export function StockBadge({ stock }: { stock: number }) {
  const { t } = useI18n();
  if (stock <= 0) return <Badge label={t('shop.stock.soldOut')} tone="danger" icon="close-circle" />;
  if (stock <= LOW_STOCK) return <Badge label={t('shop.stock.onlyLeft', { n: stock })} tone="warning" icon="flame" />;
  return <Badge label={t('shop.stock.inStock')} tone="success" icon="checkmark-circle" />;
}

export function QuantityStepper({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const { t } = useI18n();
  const step = (d: number) => {
    const next = Math.min(max, Math.max(1, value + d));
    if (next !== value) {
      Haptics.selectionAsync().catch(() => undefined);
      onChange(next);
    }
  };
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityLabel={t('shop.product.decrease')}
        onPress={() => step(-1)}
        disabled={value <= 1}
        hitSlop={6}
        style={[styles.stepBtn, value <= 1 && { opacity: 0.35 }]}
      >
        <Ionicons name="remove" size={18} color={colors.accent} />
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable
        accessibilityLabel={t('shop.product.increase')}
        onPress={() => step(1)}
        disabled={value >= max}
        hitSlop={6}
        style={[styles.stepBtn, value >= max && { opacity: 0.35 }]}
      >
        <Ionicons name="add" size={18} color={colors.accent} />
      </Pressable>
    </View>
  );
}

type Tone = 'success' | 'danger' | 'warning' | 'info' | 'accent' | 'muted';

export const ORDER_STATUS_TONE: Record<ProductOrderStatus, Tone> = {
  PENDING_PAYMENT: 'warning',
  PAID: 'info',
  PROCESSING: 'accent',
  SHIPPED: 'accent',
  DELIVERED: 'success',
  CANCELLED: 'danger',
  REFUNDED: 'danger',
};

export const ORDER_STATUS_ICON: Record<ProductOrderStatus, IconName> = {
  PENDING_PAYMENT: 'time-outline',
  PAID: 'card',
  PROCESSING: 'cube',
  SHIPPED: 'car',
  DELIVERED: 'checkmark-done',
  CANCELLED: 'close',
  REFUNDED: 'return-down-back',
};

/** Fulfilment steps after payment, in order. */
export const ORDER_FLOW: ProductOrderStatus[] = [
  ProductOrderStatus.PAID,
  ProductOrderStatus.PROCESSING,
  ProductOrderStatus.SHIPPED,
  ProductOrderStatus.DELIVERED,
];

export function OrderStatusBadge({ status }: { status: ProductOrderStatus }) {
  const { t } = useI18n();
  return <Badge label={t(`common.orderStatus.${status}`)} tone={ORDER_STATUS_TONE[status] ?? 'muted'} dot />;
}

export function paymentStateLabel(t: ReturnType<typeof useI18n>['t'], status: PaymentStatus) {
  return t(`shop.order.paymentState.${status}`);
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: '#FCFAF7',
    padding: 3,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 34, textAlign: 'center', fontFamily: fonts.extrabold, fontSize: 16, color: colors.foreground },
});
