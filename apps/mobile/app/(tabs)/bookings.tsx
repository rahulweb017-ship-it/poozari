import Ionicons from '@expo/vector-icons/Ionicons';
import { BookingStatus, formatInr, type Booking } from '@poozari/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { PujaImage } from '@/components/puja-card';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Card, EmptyState, ErrorBox, Segmented, SkeletonList, StatusPill, T } from '@/components/ui';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, fonts, radius, space } from '@/theme';

type Filter = 'upcoming' | 'past';
const PAST = new Set<BookingStatus>([BookingStatus.COMPLETED, BookingStatus.CANCELLED, BookingStatus.REFUNDED]);

// Time slots are stored in English on the booking; show them in the reader's language.
const SLOT_KEYS: Record<string, MessageKey> = {
  'Early morning': 'booking.slots.earlyMorning',
  Morning: 'booking.slots.morning',
  Afternoon: 'booking.slots.afternoon',
  Evening: 'booking.slots.evening',
};

export default function MyBookingsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setError('');
    try {
      setBookings(await api.myBookings());
    } catch (e) {
      setError(errorMessage(e, t('booking.list.loadError')));
      setBookings((b) => b ?? []);
    }
  }, [user, t]);

  // Refresh whenever the tab is shown, e.g. after paying for a booking.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = useMemo(
    () => (bookings ?? []).filter((b) => (filter === 'past' ? PAST.has(b.status) : !PAST.has(b.status))),
    [bookings, filter],
  );
  const upcomingCount = (bookings ?? []).filter((b) => !PAST.has(b.status)).length;

  if (!ready) return null;
  if (!user) return <SignInPrompt icon="calendar-outline" message={t('booking.list.signIn')} next="/(tabs)/bookings" />;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={bookings ? visible : []}
      keyExtractor={(b) => b.id}
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 32 }}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: 4 }}>
          <Segmented<Filter>
            options={[
              {
                value: 'upcoming',
                label: upcomingCount ? t('booking.list.upcomingCount', { n: upcomingCount }) : t('booking.list.upcoming'),
              },
              { value: 'past', label: t('booking.list.past') },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <ErrorBox message={error} />
        </View>
      }
      ListEmptyComponent={
        bookings ? (
          <EmptyState
            icon="calendar-outline"
            title={filter === 'upcoming' ? t('booking.list.emptyUpcomingTitle') : t('booking.list.emptyPastTitle')}
            text={filter === 'upcoming' ? t('booking.list.emptyUpcomingText') : t('booking.list.emptyPastText')}
            action={filter === 'upcoming' ? t('booking.list.explore') : undefined}
            onAction={() => router.push('/(tabs)')}
          />
        ) : (
          <SkeletonList count={3} image={false} />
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
      renderItem={({ item }) => <BookingCard booking={item} />}
    />
  );
}

function BookingCard({ booking: b }: { booking: Booking }) {
  const { t, loc } = useI18n();
  const pending = b.status === BookingStatus.PENDING_PAYMENT;
  return (
    <Card padded={false} onPress={() => router.push(`/booking/${b.id}`)} style={{ overflow: 'hidden' }}>
      <View style={styles.body}>
        <PujaImage uri={absoluteUrl(b.puja.imageUrl)} style={styles.thumb} width={84} />
        <View style={{ flex: 1, gap: 6 }}>
          <StatusPill status={b.status} />
          <T variant="h3" numberOfLines={2}>
            {loc(b.puja, 'title')}
          </T>
          <T variant="caption" numberOfLines={1}>
            {loc(b.package, 'name')} · {b.reference}
          </T>
        </View>
      </View>
      <View style={styles.meta}>
        <View style={styles.metaItem}>
          <Ionicons name="calendar-outline" size={15} color={colors.muted} />
          <Text style={styles.metaText}>
            {formatDate(b.preferredDate)}
            {b.preferredTime ? ` · ${SLOT_KEYS[b.preferredTime] ? t(SLOT_KEYS[b.preferredTime]) : b.preferredTime}` : ''}
          </Text>
        </View>
        <T variant="price">{formatInr(b.amountInr)}</T>
      </View>
      {pending ? (
        <View style={styles.payStrip}>
          <Ionicons name="time-outline" size={16} color={colors.warning} />
          <Text style={styles.payText}>{t('booking.list.paymentPending')}</Text>
          <Text style={styles.payCta}>{t('booking.list.payNow')}</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { flexDirection: 'row', gap: space.md, padding: space.md },
  thumb: { width: 84, height: 84, borderRadius: radius.md },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: space.md,
    paddingVertical: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  metaText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.inkSoft },
  payStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.warningSoft, paddingHorizontal: space.md, paddingVertical: 10 },
  payText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.warning, flex: 1 },
  payCta: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent },
});
