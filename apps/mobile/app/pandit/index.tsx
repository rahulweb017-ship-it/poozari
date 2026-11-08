import { BookingStatus, formatInr, type Booking } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  ErrorBox,
  IconButton,
  InfoRow,
  Input,
  Ionicons,
  Segmented,
  SkeletonList,
  StatusPill,
  T,
  type IconName,
} from '@/components/ui';
import { absoluteUrl, api, errorMessage } from '@/lib/api';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, fonts, radius, space } from '@/theme';

const NEXT_ACTION: Partial<Record<BookingStatus, { to: BookingStatus; label: MessageKey; icon: IconName }>> = {
  [BookingStatus.ASSIGNED]: { to: BookingStatus.ACCEPTED, label: 'pandit.bookings.accept', icon: 'checkmark-circle' },
  [BookingStatus.ACCEPTED]: { to: BookingStatus.SCHEDULED, label: 'pandit.bookings.markScheduled', icon: 'calendar' },
  [BookingStatus.SCHEDULED]: { to: BookingStatus.IN_PROGRESS, label: 'pandit.bookings.start', icon: 'flame' },
};

const DONE = new Set<BookingStatus>([BookingStatus.COMPLETED, BookingStatus.CANCELLED, BookingStatus.REFUNDED]);

type Filter = 'active' | 'done';

export default function PanditBookingsScreen() {
  const { t, loc } = useI18n();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [filter, setFilter] = useState<Filter>('active');
  const [videoUrl, setVideoUrl] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setBookings(await api.panditBookings());
    } catch (e) {
      setError(errorMessage(e, t('pandit.bookings.loadFailed')));
      setBookings((b) => b ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function updateStatus(b: Booking, to: BookingStatus) {
    setBusy(b.id);
    setError('');
    try {
      await api.panditUpdateStatus(b.id, to);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await load();
    } catch (e) {
      setError(errorMessage(e, t('pandit.bookings.updateFailed')));
    } finally {
      setBusy(null);
    }
  }

  function complete(b: Booking) {
    const url = videoUrl[b.id]?.trim();
    if (!url) return;
    Alert.alert(t('pandit.bookings.confirmTitle'), t('pandit.bookings.confirmText'), [
      { text: t('common.actions.cancel'), style: 'cancel' },
      {
        text: t('pandit.bookings.confirmOk'),
        onPress: async () => {
          setBusy(b.id);
          setError('');
          try {
            await api.panditUploadVideo(b.id, { videoUrl: url });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
            await load();
          } catch (e) {
            setError(errorMessage(e, t('pandit.bookings.completeFailed')));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  if (!bookings) return <SkeletonList count={3} image={false} />;
  const activeCount = bookings.filter((b) => !DONE.has(b.status)).length;
  const visible = bookings.filter((b) => (filter === 'done' ? DONE.has(b.status) : !DONE.has(b.status)));

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={visible}
      keyExtractor={(b) => b.id}
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 32 }}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: 4 }}>
          <Segmented<Filter>
            options={[
              { value: 'active', label: activeCount ? t('pandit.bookings.activeCount', { n: activeCount }) : t('pandit.bookings.active') },
              { value: 'done', label: t('pandit.bookings.completed') },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <ErrorBox message={error} />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="clipboard-outline"
          title={filter === 'active' ? t('pandit.bookings.emptyActiveTitle') : t('pandit.bookings.emptyDoneTitle')}
          text={
            filter === 'active'
              ? t('pandit.bookings.emptyActiveText')
              : t('pandit.bookings.emptyDoneText')
          }
        />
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
      renderItem={({ item: b }) => {
        const action = NEXT_ACTION[b.status];
        const canComplete = b.status === BookingStatus.SCHEDULED || b.status === BookingStatus.IN_PROGRESS;
        const address = [b.addressLine, b.city, b.pincode].filter(Boolean).join(', ');
        const video = absoluteUrl(b.videoUrl);
        return (
          <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
            <View style={styles.head}>
              <View style={{ flex: 1, gap: 6 }}>
                <StatusPill status={b.status} />
                <T variant="h3">{loc(b.puja, 'title')}</T>
                <T variant="caption">
                  {b.reference} · {loc(b.package, 'name')}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T variant="caption">{t('pandit.bookings.amount')}</T>
                <T variant="price">{formatInr(b.amountInr)}</T>
              </View>
            </View>

            <View style={styles.devotee}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={18} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{b.devoteeName}</T>
                {b.gotra ? <T variant="caption">{t('pandit.bookings.gotra', { gotra: b.gotra })}</T> : null}
              </View>
              {b.contactPhone ? (
                <IconButton
                  icon="call"
                  color="#fff"
                  background={colors.success}
                  size={38}
                  onPress={() => Linking.openURL(`tel:${b.contactPhone}`)}
                />
              ) : null}
            </View>

            <View style={styles.section}>
              <InfoRow
                icon="calendar-outline"
                label={t('pandit.bookings.date')}
                value={`${formatDate(b.preferredDate)}${b.preferredTime ? ` · ${b.preferredTime}` : ''}`}
              />
              {address ? (
                <Pressable onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(address)}`)}>
                  <InfoRow icon="location-outline" label={t('pandit.bookings.address')} value={address} />
                </Pressable>
              ) : null}
            </View>

            {b.addons.length || b.notes ? (
              <View style={[styles.section, { gap: space.sm }]}>
                {b.addons.length ? (
                  <View style={[styles.note, { backgroundColor: colors.successSoft }]}>
                    <Ionicons name="flower-outline" size={16} color={colors.success} />
                    <Text style={[styles.noteText, { color: colors.success }]}>
                      {t('pandit.bookings.bring', { items: b.addons.map((a) => loc(a, 'name')).join(', ') })}
                    </Text>
                  </View>
                ) : null}
                {b.notes ? (
                  <View style={[styles.note, { backgroundColor: colors.warningSoft }]}>
                    <Ionicons name="document-text-outline" size={16} color={colors.warning} />
                    <Text style={[styles.noteText, { color: colors.warning }]}>{b.notes}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {action || canComplete || video ? (
              <View style={[styles.section, { gap: space.md }]}>
                {action ? (
                  <Button
                    title={t(action.label)}
                    icon={action.icon}
                    loading={busy === b.id}
                    onPress={() => updateStatus(b, action.to)}
                  />
                ) : null}
                {canComplete ? (
                  <>
                    <Input
                      label={t('pandit.bookings.videoLabel')}
                      icon="link-outline"
                      placeholder="https://…"
                      autoCapitalize="none"
                      keyboardType="url"
                      value={videoUrl[b.id] ?? ''}
                      onChangeText={(v) => setVideoUrl((s) => ({ ...s, [b.id]: v }))}
                      hint={t('pandit.bookings.videoHint')}
                    />
                    <Button
                      title={t('pandit.bookings.complete')}
                      icon="checkmark-done"
                      variant="outline"
                      disabled={busy === b.id || !videoUrl[b.id]?.trim()}
                      onPress={() => complete(b)}
                    />
                  </>
                ) : null}
                {video ? (
                  <Button title={t('pandit.bookings.viewVideo')} icon="play-circle-outline" variant="secondary" size="md" onPress={() => Linking.openURL(video)} />
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: space.md, padding: space.lg },
  devotee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { paddingHorizontal: space.lg, paddingVertical: space.md },
  note: { flexDirection: 'row', gap: 8, borderRadius: radius.sm, padding: 10, alignItems: 'flex-start' },
  noteText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
});
