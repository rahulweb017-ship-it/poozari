import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { formatInr, PujaLocationType, type Addon, type Puja } from '@poozari/shared';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { PujaImage } from '@/components/puja-card';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorBox,
  Input,
  Loading,
  Row,
  Screen,
  SelectField,
  StickyFooter,
  T,
  type IconName,
} from '@/components/ui';
import type { MessageKey } from '@/i18n';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateLocale, useI18n } from '@/lib/i18n';
import { runPayment, useCheckout } from '@/lib/payments';
import { colors, radius, space } from '@/theme';

// The English value is what the booking stores; only the chip label is translated.
const TIME_SLOTS: { value: string; label: MessageKey }[] = [
  { value: 'Early morning', label: 'booking.slots.earlyMorning' },
  { value: 'Morning', label: 'booking.slots.morning' },
  { value: 'Afternoon', label: 'booking.slots.afternoon' },
  { value: 'Evening', label: 'booking.slots.evening' },
];

function toYmd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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

export default function BookScreen() {
  const { user, ready } = useAuth();
  const { slug, packageId } = useLocalSearchParams<{ slug: string; packageId?: string }>();
  const checkout = useCheckout();
  const { t, lang, loc } = useI18n();

  const [puja, setPuja] = useState<Puja | null>(null);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [showDate, setShowDate] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    devoteeName: '',
    gotra: '',
    contactPhone: '',
    contactEmail: '',
    preferredDate: '',
    preferredTime: '',
    addressLine: '',
    city: '',
    pincode: '',
    notes: '',
  });

  useEffect(() => {
    api.getPuja(slug).then(setPuja).catch((e) => setError(errorMessage(e, t('booking.form.loadError'))));
    // Add-ons are optional; a failed load just hides them.
    api.listAddons().then(setAddons).catch(() => setAddons([]));
  }, [slug]);

  // Pre-fill from the saved profile; only blank fields are filled.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      devoteeName: f.devoteeName || user.name,
      contactPhone: f.contactPhone || user.phone || '',
      contactEmail: f.contactEmail || user.email || '',
    }));
    api
      .myProfile()
      .then((p) =>
        setForm((f) => ({
          ...f,
          gotra: f.gotra || p.gotra || '',
          contactEmail: f.contactEmail || p.email || '',
          addressLine: f.addressLine || p.addressLine || '',
          city: f.city || p.city || '',
          pincode: f.pincode || p.pincode || '',
        })),
      )
      .catch(() => undefined);
  }, [user]);

  const pkg = useMemo(() => puja?.packages.find((p) => p.id === packageId) ?? puja?.packages[0], [puja, packageId]);
  const chosen = addons.filter((a) => addonIds.includes(a.id));
  // Display only; the API prices the booking itself.
  const total = (pkg?.priceInr ?? 0) + chosen.reduce((s, a) => s + a.priceInr, 0);

  if (ready && !user) {
    return <Redirect href={`/login?next=${encodeURIComponent(`/book/${slug}?packageId=${packageId ?? ''}`)}`} />;
  }
  if (!puja || !pkg) {
    return error ? (
      <Screen>
        <ErrorBox message={error} />
      </Screen>
    ) : (
      <Loading />
    );
  }

  const isHome = puja.locationType === PujaLocationType.HOME;
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const missing = {
    devoteeName: !form.devoteeName.trim(),
    contactPhone: !form.contactPhone.trim(),
    preferredDate: !form.preferredDate,
    addressLine: isHome && !form.addressLine.trim(),
    city: isHome && !form.city.trim(),
  };
  const invalid = Object.values(missing).some(Boolean);
  const req = (k: keyof typeof missing) => (attempted && missing[k] ? t('common.errors.required') : undefined);

  async function submit() {
    setAttempted(true);
    if (!puja || !pkg || invalid) {
      setError(invalid ? t('common.errors.fillHighlighted') : '');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const booking = await api.createBooking({
        pujaId: puja.id,
        packageId: pkg.id,
        addonIds,
        devoteeName: form.devoteeName.trim(),
        gotra: form.gotra.trim() || undefined,
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim() || undefined,
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime.trim() || undefined,
        addressLine: form.addressLine.trim() || undefined,
        city: form.city.trim() || undefined,
        pincode: form.pincode.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      try {
        const outcome = await runPayment({
          createOrder: () => api.createPaymentOrder(booking.id),
          verify: (r) => api.verifyPayment(booking.id, r),
          open: checkout.open,
          description: loc(puja, 'title'),
          prefill: { name: form.devoteeName, contact: form.contactPhone, email: form.contactEmail },
        });
        router.replace(`/booking/${booking.id}${outcome === 'paid' ? '?paid=1' : ''}`);
      } catch (e) {
        // The booking exists as PENDING_PAYMENT; the devotee can retry from it.
        router.replace(`/booking/${booking.id}?payError=${encodeURIComponent(errorMessage(e))}`);
      }
    } catch (e) {
      setError(errorMessage(e, t('booking.form.createError')));
      setSubmitting(false);
    }
  }

  const dateLabel = form.preferredDate
    ? new Date(`${form.preferredDate}T00:00:00`).toLocaleDateString(dateLocale(lang), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {checkout.element}
      <Screen style={{ paddingBottom: 130 }}>
        <Card style={styles.summary}>
          <PujaImage uri={absoluteUrl(puja.imageUrl)} style={styles.thumb} width={76} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3" numberOfLines={2}>
              {loc(puja, 'title')}
            </T>
            <T variant="caption">{loc(pkg, 'name')}</T>
            <T variant="price">{formatInr(pkg.priceInr)}</T>
          </View>
        </Card>

        <ErrorBox message={error} />

        <SectionCard icon="person" title={t('booking.form.sankalpTitle')} subtitle={t('booking.form.sankalpSubtitle')}>
          <Input label={t('booking.form.devoteeName')} icon="person-outline" value={form.devoteeName} onChangeText={set('devoteeName')} error={req('devoteeName')} />
          <Input label={t('booking.form.gotra')} icon="leaf-outline" placeholder={t('booking.form.gotraPlaceholder')} value={form.gotra} onChangeText={set('gotra')} />
          <Input
            label={t('booking.form.phone')}
            icon="call-outline"
            keyboardType="phone-pad"
            value={form.contactPhone}
            onChangeText={set('contactPhone')}
            error={req('contactPhone')}
          />
          <Input
            label={t('booking.form.email')}
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder={t('booking.form.emailPlaceholder')}
            value={form.contactEmail}
            onChangeText={set('contactEmail')}
          />
        </SectionCard>

        <SectionCard icon="calendar" title={t('booking.form.dateTitle')} subtitle={t('booking.form.dateSubtitle')}>
          <SelectField
            label={t('booking.form.preferredDate')}
            icon="calendar-outline"
            value={dateLabel}
            placeholder={t('booking.form.chooseDate')} onPress={() => setShowDate(true)} />
          {attempted && missing.preferredDate ? (
            <T variant="caption" color={colors.danger}>
              {t('common.errors.required')}
            </T>
          ) : null}
          {showDate ? (
            <DateTimePicker
              mode="date"
              minimumDate={new Date()}
              value={form.preferredDate ? new Date(`${form.preferredDate}T00:00:00`) : new Date()}
              onChange={(event, date) => {
                setShowDate(false);
                if (event.type === 'set' && date) set('preferredDate')(toYmd(date));
              }}
            />
          ) : null}
          <T variant="label">{t('booking.form.preferredTime')}</T>
          <View style={styles.slots}>
            {TIME_SLOTS.map((s) => (
              <Chip
                key={s.value}
                label={t(s.label)}
                active={form.preferredTime === s.value}
                onPress={() => set('preferredTime')(form.preferredTime === s.value ? '' : s.value)}
              />
            ))}
          </View>
        </SectionCard>

        {isHome ? (
          <SectionCard icon="location" title={t('booking.form.addressTitle')} subtitle={t('booking.form.addressSubtitle')}>
            <Input label={t('booking.form.address')} icon="home-outline" value={form.addressLine} onChangeText={set('addressLine')} error={req('addressLine')} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1.4 }}>
                <Input label={t('booking.form.city')} value={form.city} onChangeText={set('city')} error={req('city')} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={t('booking.form.pincode')} keyboardType="number-pad" maxLength={6} value={form.pincode} onChangeText={set('pincode')} />
              </View>
            </View>
          </SectionCard>
        ) : null}

        {addons.length > 0 ? (
          <SectionCard icon="gift" title={t('booking.form.addonsTitle')} subtitle={t('booking.form.addonsSubtitle')}>
            {addons.map((a) => {
              const checked = addonIds.includes(a.id);
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAddonIds((ids) => (checked ? ids.filter((x) => x !== a.id) : [...ids, a.id]))}
                  style={[styles.addon, checked && styles.addonActive]}
                >
                  <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? colors.accent : colors.placeholder} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{loc(a, 'name')}</T>
                    {loc(a, 'description') ? (
                      <T variant="caption" numberOfLines={2}>
                        {loc(a, 'description')}
                      </T>
                    ) : null}
                  </View>
                  <T variant="bodyStrong" color={colors.accent}>
                    +{formatInr(a.priceInr)}
                  </T>
                </Pressable>
              );
            })}
          </SectionCard>
        ) : null}

        <SectionCard icon="chatbubble-ellipses" title={t('booking.form.notesTitle')}>
          <Input multiline placeholder={t('booking.form.notesPlaceholder')} value={form.notes} onChangeText={set('notes')} />
        </SectionCard>

        <Card>
          <T variant="h3" style={{ marginBottom: 4 }}>
            {t('booking.form.priceDetails')}
          </T>
          <Row label={loc(pkg, 'name')} value={formatInr(pkg.priceInr)} />
          {chosen.map((a) => (
            <Row key={a.id} label={loc(a, 'name')} value={formatInr(a.priceInr)} />
          ))}
          <Divider style={{ marginVertical: 6 }} />
          <Row label={t('booking.form.totalPayable')} value={formatInr(total)} strong />
          <View style={styles.secure}>
            <Ionicons name="shield-checkmark" size={16} color={colors.success} />
            <T variant="caption" style={{ flex: 1 }}>
              {t('booking.form.secure')}
            </T>
          </View>
        </Card>
      </Screen>

      <StickyFooter>
        <View style={{ flex: 1 }}>
          <T variant="caption">{t('booking.form.total')}</T>
          <T variant="price" style={{ fontSize: 20 }}>
            {formatInr(total)}
          </T>
        </View>
        <Button
          title={submitting ? t('booking.form.processing') : t('booking.form.proceed')} icon="lock-closed" loading={submitting} style={{ flex: 1.5 }} onPress={submit} />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb: { width: 76, height: 76, borderRadius: radius.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
  },
  addonActive: { borderColor: colors.accent, backgroundColor: '#FFFBF7' },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, backgroundColor: colors.successSoft, borderRadius: radius.sm, padding: 10 },
});
