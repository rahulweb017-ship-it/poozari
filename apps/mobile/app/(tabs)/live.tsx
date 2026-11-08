import { LiveSessionStatus, type LiveSession } from '@poozari/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Badge, EmptyState, ErrorBox, Ionicons, SkeletonList, T } from '@/components/ui';
import { api, errorMessage, IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/lib/currency';
import { useI18n } from '@/lib/i18n';
import { formatDateTime, timeUntil } from '@/lib/labels';
import { canBuyLiveInApp } from '@/lib/live';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

export default function LiveListScreen() {
  const { t } = useI18n();
  const { user, ready } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    // Wait for the stored session, so a joined list isn't requested without a token.
    if (!canBuyLiveInApp && !user) return;
    try {
      setSessions(await (canBuyLiveInApp ? api.listLiveSessions() : api.myLiveSessions()));
    } catch (e) {
      setError(errorMessage(e, t('live.list.loadError')));
      setSessions((s) => s ?? []);
    }
  }, [t, user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!canBuyLiveInApp && ready && !user) {
    return <SignInPrompt icon="radio-outline" message={t('live.list.signInPrompt')} next="/(tabs)/live" />;
  }
  if (!sessions) return <SkeletonList count={2} />;

  const live = sessions.filter((s) => s.status === LiveSessionStatus.LIVE);
  const upcoming = sessions
    .filter((s) => s.status === LiveSessionStatus.SCHEDULED)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const sections = [
    { key: 'live', title: t('live.list.liveTitle'), subtitle: t('live.list.liveSubtitle'), data: live },
    { key: 'upcoming', title: t('live.list.upcomingTitle'), subtitle: t('live.list.upcomingSubtitle'), data: upcoming },
  ].filter((s) => s.data.length);

  return (
    <SectionList
      style={{ backgroundColor: colors.background }}
      sections={sections}
      keyExtractor={(s) => s.id}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
      stickySectionHeadersEnabled={false}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      SectionSeparatorComponent={() => <View style={{ height: space.md }} />}
      ListHeaderComponent={<ErrorBox message={error} />}
      ListEmptyComponent={
        <EmptyState
          icon="radio-outline"
          title={canBuyLiveInApp ? t('live.list.emptyTitle') : t('live.list.joinedEmptyTitle')}
          text={canBuyLiveInApp ? t('live.list.emptyText') : t('live.list.joinedEmptyText')}
        />
      }
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          {section.key === 'live' ? <View style={styles.liveDot} /> : null}
          <View style={{ flex: 1 }}>
            <T variant="h2">{section.title}</T>
            {canBuyLiveInApp ? <T variant="caption">{section.subtitle}</T> : null}
          </View>
        </View>
      )}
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
      renderItem={({ item }) => <LiveCard session={item} />}
    />
  );
}

function LiveCard({ session }: { session: LiveSession }) {
  const { t } = useI18n();
  const { format } = useCurrency();
  const isLive = session.status === LiveSessionStatus.LIVE;
  const thumb = sizedImageUrl(session.thumbnailUrl);
  const countdown = isLive ? '' : timeUntil(session.scheduledAt);
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
      onPress={() => router.push(`/live/${session.id}`)}
    >
      <View>
        {thumb ? (
          <Image source={{ uri: thumb, headers: IMAGE_HEADERS }} style={styles.thumb} contentFit="cover" transition={250} />
        ) : (
          <LinearGradient colors={gradients.dark} style={[styles.thumb, styles.center]}>
            <Ionicons name="flame" size={44} color={colors.gold} />
          </LinearGradient>
        )}
        <LinearGradient colors={gradients.scrim} style={styles.scrim} />
        <View style={styles.topRow}>
          {isLive ? (
            <Badge label={t('live.badges.live')} tone="live" dot />
          ) : (
            <View style={styles.glass}>
              <Ionicons name="time-outline" size={12} color="#fff" />
              <Text style={styles.glassText}>{countdown ? t('live.list.startsIn', { time: countdown }) : formatDateTime(session.scheduledAt)}</Text>
            </View>
          )}
          {session.hasAccess ? <Badge label={t('live.list.joined')} tone="success" icon="checkmark" /> : null}
        </View>
        {isLive ? (
          <View style={styles.playBtn}>
            <Ionicons name="play" size={24} color={colors.accent} style={{ marginLeft: 3 }} />
          </View>
        ) : null}
      </View>
      <View style={{ padding: space.lg, gap: 6 }}>
        <T variant="h2" numberOfLines={2}>
          {session.title}
        </T>
        <View style={styles.metaRow}>
          {session.pandit ? (
            <View style={styles.meta}>
              <Ionicons name="person-circle-outline" size={15} color={colors.muted} />
              <T variant="caption" numberOfLines={1}>
                {session.pandit.displayName}
              </T>
            </View>
          ) : null}
          {!isLive ? (
            <View style={styles.meta}>
              <Ionicons name="calendar-outline" size={14} color={colors.muted} />
              <T variant="caption">{formatDateTime(session.scheduledAt)}</T>
            </View>
          ) : null}
        </View>
        <View style={[styles.footer, !canBuyLiveInApp && { justifyContent: 'flex-end' }]}>
          {canBuyLiveInApp ? (
            <T variant="price">{session.joinPriceInr > 0 ? format(session.joinPriceInr) : t('live.badges.free')}</T>
          ) : null}
          <View style={styles.cta}>
            <Text style={styles.ctaText}>{session.hasAccess ? (isLive ? t('live.list.watchNow') : t('live.list.view')) : t('live.list.join')}</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.accent} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.live },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  thumb: { width: '100%', aspectRatio: 16 / 9 },
  center: { alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 },
  topRow: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  glass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(30,16,6,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  glassText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
  playBtn: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  ctaText: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent },
});
