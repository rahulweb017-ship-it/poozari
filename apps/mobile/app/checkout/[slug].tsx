import Ionicons from '@expo/vector-icons/Ionicons';
import { formatInr, UserRole, type Product } from '@poozari/shared';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { ProductImage } from '@/components/product-card';
import { MAX_PER_ORDER, QuantityStepper } from '@/components/shop-ui';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorBox,
  Input,
  Loading,
  Row,
  Screen,
  StickyFooter,
  T,
  type IconName,
} from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PriceNote, useCurrency } from '@/lib/currency';
import { t as translate, useI18n } from '@/lib/i18n';
import { runPayment, useCheckout } from '@/lib/payments';
import { colors, radius, space } from '@/theme';

const PHONE_RE = /^(\+?91)?[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = 'customerName' | 'contactPhone' | 'contactEmail' | 'addressLine' | 'city' | 'state' | 'pincode';

function clampQuantity(raw?: string) {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) ? Math.min(MAX_PER_ORDER, Math.max(1, n)) : 1;
}

/** Spaces and dashes are common when typing a number; the API wants digits only. */
function normalizePhone(v: string) {
  return v.replace(/[\s-]/g, '');
}

function SectionCard({ icon, title, subtitle, children }: { icon: IconName; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="h3">{title}</T>
          {subtitle ? <T variant="caption">{subtitle}</T> : null}
        </View>
      </View>
      {children}
    </Card>
  );
}

export default function CheckoutScreen() {
  const { slug, quantity: quantityParam } = useLocalSearchParams<{ slug: string; quantity?: string }>();
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const { format } = useCurrency();
  const checkout = useCheckout();

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(() => clampQuantity(quantityParam));
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<Record<Field, string>>({
    customerName: '',
    contactPhone: '',
    contactEmail: '',
    addressLine: '',
    city: '',
    state: '',
    pincode: '',
  });

  const isCustomer = user?.role === UserRole.CUSTOMER;

  useEffect(() => {
    api
      .getProduct(slug)
      .then(setProduct)
      .catch((e) => setLoadError(errorMessage(e, translate('shop.checkout.errorLoad'))));
  }, [slug]);

  // Pre-fill from the account and saved profile; only blank fields are filled.
  useEffect(() => {
    if (!user || user.role !== UserRole.CUSTOMER) return;
    setForm((f) => ({
      ...f,
      customerName: f.customerName || user.name || '',
      contactPhone: f.contactPhone || user.phone || '',
      contactEmail: f.contactEmail || user.email || '',
    }));
    api
      .myProfile()
      .then((p) =>
        setForm((f) => ({
          ...f,
          customerName: f.customerName || p.name || '',
          contactPhone: f.contactPhone || p.phone || '',
          contactEmail: f.contactEmail || p.email || '',
          addressLine: f.addressLine || p.addressLine || '',
          city: f.city || p.city || '',
          state: f.state || p.state || '',
          pincode: f.pincode || p.pincode || '',
        })),
      )
      .catch(() => undefined);
  }, [user]);

  if (ready && !user) {
    return <Redirect href={`/login?next=${encodeURIComponent(`/checkout/${slug}?quantity=${quantity}`)}`} />;
  }
  if (ready && user && !isCustomer) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <EmptyState
          icon="person-circle-outline"
          title={t('shop.checkout.customerOnlyTitle')}
          text={t('shop.checkout.customerOnlyText')}
          action={t('shop.checkout.backToShop')}
          onAction={() => router.replace('/(tabs)/shop')}
        />
      </View>
    );
  }
  if (!product || !ready) {
    return loadError ? (
      <Screen>
        <ErrorBox message={loadError} />
      </Screen>
    ) : (
      <Loading />
    );
  }

  const stock = Math.max(0, product.isActive ? product.stockQuantity : 0);
  if (stock <= 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <EmptyState
          icon="close-circle-outline"
          title={t('shop.stock.soldOut')}
          text={t('shop.checkout.soldOutText')}
          action={t('shop.checkout.backToShop')}
          onAction={() => router.replace('/(tabs)/shop')}
        />
      </View>
    );
  }

  const max = Math.min(stock, MAX_PER_ORDER);
  const qty = Math.min(quantity, max);
  // Display only; the API prices the order itself.
  const total = product.priceInr * qty;

  const set = (k: Field) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const value = (k: Field) => form[k].trim();

  const problems: Partial<Record<Field, string>> = {};
  const required = t('common.errors.required');
  if (!value('customerName')) problems.customerName = required;
  else if (value('customerName').length < 2) problems.customerName = t('shop.checkout.nameShort');
  if (!value('contactPhone')) problems.contactPhone = required;
  else if (!PHONE_RE.test(normalizePhone(value('contactPhone')))) problems.contactPhone = t('common.errors.phone');
  if (value('contactEmail') && !EMAIL_RE.test(value('contactEmail'))) problems.contactEmail = t('common.errors.email');
  if (!value('addressLine')) problems.addressLine = required;
  else if (value('addressLine').length < 5) problems.addressLine = t('shop.checkout.addressShort');
  if (!value('city')) problems.city = required;
  else if (value('city').length < 2) problems.city = t('shop.checkout.nameShort');
  if (!value('state')) problems.state = required;
  else if (value('state').length < 2) problems.state = t('shop.checkout.nameShort');
  if (!value('pincode')) problems.pincode = required;
  else if (!/^\d{6}$/.test(value('pincode'))) problems.pincode = t('common.errors.pincode');

  const invalid = Object.keys(problems).length > 0;
  const err = (k: Field) => (attempted ? problems[k] : undefined);

  async function submit() {
    if (!product) return;
    setAttempted(true);
    if (invalid) {
      setError(t('common.errors.fillHighlighted'));
      return;
    }
    setError('');
    setSubmitting(true);
    const contactEmail = value('contactEmail') || undefined;
    try {
      const order = await api.createProductOrder({
        productId: product.id,
        quantity: qty,
        customerName: value('customerName'),
        contactPhone: normalizePhone(value('contactPhone')),
        contactEmail,
        addressLine: value('addressLine'),
        city: value('city'),
        state: value('state'),
        pincode: value('pincode'),
      });
      try {
        const outcome = await runPayment({
          createOrder: () => api.createProductPaymentOrder(order.id),
          verify: (r) => api.verifyProductPayment(order.id, r),
          open: checkout.open,
          description: product.name,
          prefill: { name: value('customerName'), contact: normalizePhone(value('contactPhone')), email: contactEmail },
        });
        router.replace(`/orders/${order.id}?${outcome === 'paid' ? 'paid=1' : 'pending=1'}`);
      } catch (e) {
        // The order exists as PENDING_PAYMENT; the customer can retry from its screen.
        router.replace(`/orders/${order.id}?payError=${encodeURIComponent(errorMessage(e, t('shop.order.payFailed')))}`);
      }
    } catch (e) {
      setError(errorMessage(e, t('shop.checkout.errorCheckout')));
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {checkout.element}
      <Screen style={{ paddingBottom: 130 }}>
        <Card style={styles.summary}>
          <ProductImage uri={product.imageUrl ?? product.images[0]} style={styles.thumb} width={92} />
          <View style={{ flex: 1, gap: 4 }}>
            {product.category ? (
              <T variant="label" color={colors.accent}>
                {product.category}
              </T>
            ) : null}
            <T variant="h3" numberOfLines={2}>
              {product.name}
            </T>
            <T variant="caption">{t('shop.checkout.unitTimesQty', { price: format(product.priceInr), quantity: qty })}</T>
            <View style={styles.summaryFoot}>
              <T variant="price">{format(total)}</T>
              <QuantityStepper value={qty} max={max} onChange={setQuantity} />
            </View>
          </View>
        </Card>

        <ErrorBox message={error} />

        <SectionCard icon="person" title={t('shop.checkout.contactTitle')} subtitle={t('shop.checkout.contactSubtitle')}>
          <Input
            label={t('shop.checkout.fullName')}
            icon="person-outline"
            autoComplete="name"
            value={form.customerName}
            onChangeText={set('customerName')}
            error={err('customerName')}
          />
          <Input
            label={t('shop.checkout.mobile')}
            icon="call-outline"
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={16}
            value={form.contactPhone}
            onChangeText={set('contactPhone')}
            error={err('contactPhone')}
          />
          <Input
            label={t('shop.checkout.email')}
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder={t('shop.checkout.emailPlaceholder')}
            value={form.contactEmail}
            onChangeText={set('contactEmail')}
            error={err('contactEmail')}
          />
        </SectionCard>

        <SectionCard icon="location" title={t('shop.checkout.deliveryTitle')} subtitle={t('shop.checkout.deliverySubtitle')}>
          <Input
            label={t('shop.checkout.address')}
            icon="home-outline"
            multiline
            placeholder={t('shop.checkout.addressPlaceholder')}
            value={form.addressLine}
            onChangeText={set('addressLine')}
            error={err('addressLine')}
          />
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>
              <Input label={t('shop.checkout.city')} value={form.city} onChangeText={set('city')} error={err('city')} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label={t('shop.checkout.state')} value={form.state} onChangeText={set('state')} error={err('state')} />
            </View>
          </View>
          <Input
            label={t('shop.checkout.pincode')}
            icon="navigate-outline"
            keyboardType="number-pad"
            maxLength={6}
            value={form.pincode}
            onChangeText={(v) => set('pincode')(v.replace(/\D/g, '').slice(0, 6))}
            error={err('pincode')}
          />
        </SectionCard>

        <Card>
          <T variant="h2">{t('shop.checkout.priceDetails')}</T>
          <Row
            label={`${t('shop.checkout.subtotal')} (${t('shop.checkout.unitTimesQty', { price: format(product.priceInr), quantity: qty })})`}
            value={format(total)}
          />
          <View style={styles.freeRow}>
            <T variant="body" style={{ flex: 1 }}>
              {t('shop.checkout.delivery')}
            </T>
            <T variant="bodyStrong" color={colors.success}>
              {t('shop.checkout.free')}
            </T>
          </View>
          <Divider style={{ marginVertical: 4 }} />
          <Row label={t('shop.checkout.total')} value={format(total)} strong />
          <PriceNote amountInr={total} />
          <View style={styles.secure}>
            <Ionicons name="shield-checkmark" size={16} color={colors.success} />
            <T variant="caption" style={{ flex: 1 }}>
              {t('shop.checkout.securePayment')}
            </T>
          </View>
        </Card>
      </Screen>

      <StickyFooter>
        <View style={{ flex: 1 }}>
          <T variant="caption">{t('shop.checkout.total')}</T>
          <T variant="price" style={{ fontSize: 20 }}>
            {formatInr(total)}
          </T>
        </View>
        <Button
          title={submitting ? t('shop.checkout.processing') : t('shop.checkout.pay', { amount: formatInr(total) })}
          icon="lock-closed"
          loading={submitting}
          style={{ flex: 1.6 }}
          onPress={submit}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb: { width: 92, height: 92, borderRadius: radius.md },
  summaryFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: 10 },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  secure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radius.sm,
    padding: 10,
  },
});
