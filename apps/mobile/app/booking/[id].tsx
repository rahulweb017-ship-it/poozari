import { BOOKING_STATUS_FLOW, BookingStatus, formatInr, PaymentStatus, type Booking } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, Share, StyleSheet, Text, View } from 'react-native';
import { PujaImage } from '@/components/puja-card';
import { SignInPrompt } from '@/components/sign-in-prompt';
import {
  Button,
  Card,
  Divider,
  ErrorBox,
  InfoBox,
  InfoRow,
  Input,
  Ionicons,
  Row,
  Screen,
  Skeleton,
  StatusPill,
  StickyFooter,
  T,
  type IconName,
} from '@/components/ui';
import type { MessageKey } from '@/i18n';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatDateTime } from '@/lib/labels';
import { runPayment, useCheckout } from '@/lib/payments';
import { askForPush } from '@/lib/push';
import { colors, fonts, gradients, radius, space } from '@/theme';

const STEP_ICONS: Record<string, IconName> = {
  [BookingStatus.PAID]: 'card',
  [BookingStatus.ASSIGNED]: 'person',
  [BookingStatus.ACCEPTED]: 'shield-checkmark',
  [BookingStatus.SCHEDULED]: 'calendar',
  [BookingStatus.IN_PROGRESS]: 'flame',
  [BookingStatus.COMPLETED]: 'checkmark-done',
};

const STEP_HINTS: Record<string, MessageKey> = {
  [BookingStatus.PAID]: 'booking.steps.PAID',
  [BookingStatus.ASSIGNED]: 'booking.steps.ASSIGNED',
  [BookingStatus.ACCEPTED]: 'booking.steps.ACCEPTED',
  [BookingStatus.SCHEDULED]: 'booking.steps.SCHEDULED',
  [BookingStatus.IN_PROGRESS]: 'booking.steps.IN_PROGRESS',
  [BookingStatus.COMPLETED]: 'booking.steps.COMPLETED',
};

const PAYMENT_STATE: Record<string, MessageKey> = {
  [PaymentStatus.CREATED]: 'booking.detail.paymentPending',
  [PaymentStatus.PAID]: 'booking.detail.paymentReceived',
  [PaymentStatus.FAILED]: 'booking.detail.paymentFailed',
  [PaymentStatus.REFUNDED]: 'booking.detail.paymentRefunded',
};

// Time slots are stored in English on the booking; show them in the reader's language.
const SLOT_KEYS: Record<string, MessageKey> = {
  'Early morning': 'booking.slots.earlyMorning',
  Morning: 'booking.slots.morning',
  Afternoon: 'booking.slots.afternoon',
  Evening: 'booking.slots.evening',
};

export default function BookingDetailScreen() {
  const { id, paid, payError } = useLocalSearchParams<{ id: string; paid?: string; payError?: string }>();
  const { user, ready } = useAuth();
  const checkout = useCheckout();
  const { t, loc, lang } = useI18n();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState(payError ?? '');
  const [notice, setNotice] = useState(paid ? t('booking.detail.paidNotice') : '');
  const [paying, setPaying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewSent, setReviewSent] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBooking(await api.getBooking(id));
    } catch (e) {
      setError(errorMessage(e, t('booking.detail.loadError')));
    }
  }, [id, t]);

  // Wait for the stored session so a cold start or deep link does not request without a token.
  useEffect(() => {
    if (ready && user) load();
  }, [load, ready, user]);

  // Just paid, with updates to come, so this is when alerts are worth asking for.
  useEffect(() => {
    if (paid && ready && user) askForPush(lang);
  }, [paid, ready, user?.id]);

  async function pay() {
    if (!booking) return;
    setError('');
    setNotice('');
    setPaying(true);
    try {
      const outcome = await runPayment({
        createOrder: () => api.createPaymentOrder(booking.id),
        verify: (r) => api.verifyPayment(booking.id, r),
        open: checkout.open,
        description: loc(booking.puja, 'title'),
        prefill: { name: booking.devoteeName, contact: booking.contactPhone, email: booking.contactEmail ?? user?.email ?? '' },
      });
      if (outcome === 'paid') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        setNotice(t('booking.detail.paidNotice'));
        await load();
        askForPush(lang);
      } else {
        setError(t('booking.detail.payCancelled'));
      }
    } catch (e) {
      setError(errorMessage(e, t('booking.detail.payFailed')));
    } finally {
      setPaying(false);
    }
  }

  async function sendReview() {
    if (!booking || !rating) return;
    setReviewBusy(true);
    setError('');
    try {
      await api.createReview(booking.id, { rating, comment: comment.trim() || undefined });
      setReviewSent(true);
    } catch (e) {
      setError(errorMessage(e, t('booking.detail.reviewError')));
    } finally {
      setReviewBusy(false);
    }
  }

  if (ready && !user) {
    return <SignInPrompt icon="receipt-outline" message={t('booking.detail.signIn')} next={`/booking/${id}`} />;
  }

  if (!booking) {
    return error ? (
      <Screen>
        <ErrorBox message={error} />
      </Screen>
    ) : (
      <DetailSkeleton />
    );
  }

  const stepIndex = BOOKING_STATUS_FLOW.indexOf(booking.status);
  const pending = booking.status === BookingStatus.PENDING_PAYMENT;
  const closed = booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.REFUNDED;
  const pandit = booking.assignment?.pandit;
  const video = absoluteUrl(booking.videoUrl);
  const address = [booking.addressLine, booking.city, booking.pincode].filter(Boolean).join(', ');
  const pujaTitle = loc(booking.puja, 'title');
  const time = booking.preferredTime ? (SLOT_KEYS[booking.preferredTime] ? t(SLOT_KEYS[booking.preferredTime]) : booking.preferredTime) : '';
  const paymentState = pending
    ? t('booking.detail.paymentPending')
    : t(PAYMENT_STATE[booking.payment?.status ?? PaymentStatus.PAID] ?? 'booking.detail.paymentReceived');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {checkout.element}
      <Screen
        style={pending ? { paddingBottom: 120 } : undefined}
        automaticallyAdjustKeyboardInsets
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
        <InfoBox message={notice} />
        <ErrorBox message={error} />

        <Card padded={false} style={{ overflow: 'hidden' }}>
          <View>
            <PujaImage uri={absoluteUrl(booking.puja.imageUrl)} style={styles.hero} />
            <LinearGradient colors={gradients.scrim} style={StyleSheet.absoluteFill} />
            <View style={styles.heroText}>
              <StatusPill status={booking.status} />
              <Text style={styles.heroTitle} numberOfLines={2}>
                {pujaTitle}
              </Text>
            </View>
          </View>
          <View style={styles.refRow}>
            <View style={{ flex: 1 }}>
              <T variant="label">{t('booking.detail.bookingId')}</T>
              <T variant="bodyStrong" selectable>
                {booking.reference}
              </T>
            </View>
            <Pressable
              hitSlop={8}
              style={styles.shareBtn}
              onPress={() =>
                Share.share({ message: t('booking.detail.shareMessage', { reference: booking.reference, title: pujaTitle }) }).catch(
                  () => undefined,
                )
              }
            >
              <Ionicons name="share-social-outline" size={16} color={colors.accent} />
              <T variant="caption" color={colors.accent} style={{ fontFamily: fonts.bold }}>
                {t('common.actions.share')}
              </T>
            </Pressable>
          </View>
        </Card>

        {closed ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={[styles.stepIcon, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="close" size={18} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">{t(`common.bookingStatus.${booking.status}`)}</T>
              <T variant="caption">
                {booking.status === BookingStatus.REFUNDED
                  ? t('booking.detail.refunded')
                  : t('booking.detail.cancelled')}
              </T>
            </View>
          </Card>
        ) : !pending ? (
          <Card>
            <T variant="h2" style={{ marginBottom: 6 }}>
              {t('booking.detail.progress')}
            </T>
            {BOOKING_STATUS_FLOW.map((s, i) => (
              <TimelineStep
                key={s}
                status={s}
                state={i < stepIndex ? 'done' : i === stepIndex ? 'current' : 'todo'}
                last={i === BOOKING_STATUS_FLOW.length - 1}
              />
            ))}
          </Card>
        ) : null}

        {video ? (
          <Card onPress={() => Linking.openURL(video)} style={styles.videoCard}>
            <View style={styles.playCircle}>
              <Ionicons name="play" size={22} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">{t('booking.detail.videoTitle')}</T>
              <T variant="caption">{t('booking.detail.videoText')}</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
          </Card>
        ) : null}

        {pandit || !closed ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={[styles.stepIcon, { width: 46, height: 46, borderRadius: 23 }]}>
              <Ionicons name={pandit ? 'person' : 'hourglass-outline'} size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="caption">{t('booking.detail.yourPandit')}</T>
              <T variant="h3">{pandit?.displayName ?? t('booking.detail.beingAssigned')}</T>
              {!pandit ? <T variant="caption">{t('booking.detail.notifyPandit')}</T> : null}
            </View>
            {pandit ? <Ionicons name="shield-checkmark" size={20} color={colors.success} /> : null}
          </Card>
        ) : null}

        <Card>
          <T variant="h2">{t('booking.detail.sankalp')}</T>
          <InfoRow icon="person-outline" label={t('booking.detail.devotee')} value={booking.devoteeName} />
          <InfoRow icon="leaf-outline" label={t('booking.detail.gotra')} value={booking.gotra} />
          <InfoRow
            icon="calendar-outline"
            label={t('booking.detail.preferredDate')}
            value={`${formatDate(booking.preferredDate)}${time ? ` · ${time}` : ''}`}
          />
          <InfoRow icon="call-outline" label={t('booking.detail.phone')} value={booking.contactPhone} />
          <InfoRow icon="mail-outline" label={t('booking.detail.email')} value={booking.contactEmail} />
          <InfoRow icon="location-outline" label={t('booking.detail.address')} value={address} />
          <InfoRow icon="document-text-outline" label={t('booking.detail.notes')} value={booking.notes} />
          <InfoRow icon="time-outline" label={t('booking.detail.bookedOn')} value={formatDateTime(booking.createdAt)} />
        </Card>

        <Card>
          <T variant="h2">{t('booking.detail.paymentSummary')}</T>
          <Row
            label={loc(booking.package, 'name') || t('booking.detail.package')}
            value={formatInr(booking.packageAmountInr ?? booking.amountInr)}
          />
          {booking.addons.map((a) => (
            <Row key={a.id} label={loc(a, 'name')} value={formatInr(a.priceInr)} />
          ))}
          <Divider style={{ marginVertical: 4 }} />
          <Row label={t('booking.detail.total')} value={formatInr(booking.amountInr)} strong />
          <View style={styles.payState}>
            <Ionicons
              name={pending ? 'time-outline' : 'checkmark-circle'}
              size={16}
              color={pending ? colors.warning : colors.success}
            />
            <T variant="caption" color={pending ? colors.warning : colors.success} style={{ fontFamily: fonts.semibold }}>
              {paymentState}
            </T>
          </View>
        </Card>

        {booking.status === BookingStatus.COMPLETED ? (
          <Card>
            <T variant="h2">{t('booking.detail.rateTitle')}</T>
            {reviewSent ? (
              <InfoBox message={t('booking.detail.reviewThanks')} />
            ) : (
              <>
                <T variant="caption">{t('booking.detail.rateText')}</T>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable
                      key={n}
                      hitSlop={6}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setRating(n);
                      }}
                    >
                      <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={34} color={n <= rating ? colors.gold : colors.border} />
                    </Pressable>
                  ))}
                </View>
                <Input placeholder={t('booking.detail.reviewPlaceholder')} multiline value={comment} onChangeText={setComment} />
                <Button title={t('booking.detail.submitReview')} loading={reviewBusy} disabled={!rating} onPress={sendReview} />
              </>
            )}
          </Card>
        ) : null}

        <Card padded={false}>
          <Pressable style={styles.help} onPress={() => router.push('/(tabs)/account')}>
            <Ionicons name="help-buoy-outline" size={20} color={colors.accent} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              {t('booking.detail.help')}
            </T>
            <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
          </Pressable>
        </Card>
      </Screen>

      {pending ? (
        <StickyFooter>
          <View style={{ flex: 1 }}>
            <T variant="caption">{t('booking.detail.amountDue')}</T>
            <T variant="price" style={{ fontSize: 20 }}>
              {formatInr(booking.amountInr)}
            </T>
          </View>
          <Button title={t('booking.detail.payNow')} icon="lock-closed" loading={paying} onPress={pay} style={{ flex: 1.3 }} />
        </StickyFooter>
      ) : null}
    </View>
  );
}

function TimelineStep({ status, state, last }: { status: BookingStatus; state: 'done' | 'current' | 'todo'; last: boolean }) {
  const { t } = useI18n();
  const active = state !== 'todo';
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <View style={{ alignItems: 'center' }}>
        <View
          style={[
            styles.stepIcon,
            state === 'done' && { backgroundColor: colors.success },
            state === 'current' && { backgroundColor: colors.accent },
            state === 'todo' && { backgroundColor: colors.line },
          ]}
        >
          <Ionicons
            name={state === 'done' ? 'checkmark' : STEP_ICONS[status]}
            size={16}
            color={active ? '#fff' : colors.placeholder}
          />
        </View>
        {!last ? <View style={[styles.stepLine, state === 'done' && { backgroundColor: colors.success }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingTop: 7, paddingBottom: last ? 0 : 18 }}>
        <T variant="bodyStrong" color={active ? colors.foreground : colors.muted}>
          {t(`common.bookingStatus.${status}`)}
        </T>
        {state === 'current' && STEP_HINTS[status] ? <T variant="caption">{t(STEP_HINTS[status])}</T> : null}
      </View>
    </View>
  );
}

function DetailSkeleton() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: space.lg, gap: space.lg }}>
      <Skeleton height={220} radius={radius.lg} />
      <Skeleton height={260} radius={radius.lg} />
      <Skeleton height={140} radius={radius.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: 170 },
  heroText: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, gap: 8 },
  heroTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: '#fff' },
  refRow: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  stepIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { width: 2, flex: 1, minHeight: 14, backgroundColor: colors.line, marginVertical: 2 },
  videoCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.live,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payState: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  stars: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg },
});
