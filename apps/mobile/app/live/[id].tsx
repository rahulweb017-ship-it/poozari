import {
  formatInr,
  LIVE_CAPTION_LANGS,
  LiveSessionStatus,
  type LiveCaption,
  type LiveCaptionLang,
  type LiveSession,
} from '@poozari/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LivePlayer } from '@/components/live-player';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  InfoRow,
  Ionicons,
  Screen,
  Skeleton,
  StickyFooter,
  T,
} from '@/components/ui';
import { api, errorMessage, IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDateTime, timeUntil } from '@/lib/labels';
import { canBuyLiveInApp } from '@/lib/live';
import { runPayment, useCheckout } from '@/lib/payments';
import { colors, fonts, gradients, radius, space } from '@/theme';

export default function LiveDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, ready } = useAuth();
  const checkout = useCheckout();
  const { t, loc } = useI18n();
  const [session, setSession] = useState<LiveSession | null>(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [caption, setCaption] = useState<LiveCaption | null>(null);
  const [lang, setLang] = useState<LiveCaptionLang>('sa');

  const load = useCallback(async () => {
    try {
      setSession(await api.getLiveSession(id));
    } catch (e) {
      setError(errorMessage(e, t('live.detail.loadError')));
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load, user]);

  // Pick up status changes (going live, ending) while the screen is open.
  useEffect(() => {
    if (!session || session.status === LiveSessionStatus.ENDED) return;
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [session, load]);

  const isLive = session?.status === LiveSessionStatus.LIVE;
  const canWatch = Boolean(session?.hasAccess && isLive && session?.playbackUrl);

  useEffect(() => {
    if (!canWatch) return;
    let stop = false;
    const tick = () =>
      api
        .getLiveCaption(id)
        .then((c) => !stop && setCaption(c))
        .catch(() => undefined);
    tick();
    const timer = setInterval(tick, 5000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [canWatch, id]);

  const langs = useMemo(
    () => (caption ? LIVE_CAPTION_LANGS.filter((l) => caption.translations[l.code]) : []),
    [caption],
  );
  const activeLang = langs.some((l) => l.code === lang) ? lang : langs[0]?.code;
  const captionText = activeLang ? caption?.translations[activeLang] : '';

  async function join() {
    if (!session) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/live/${session.id}`)}`);
      return;
    }
    setError('');
    setPaying(true);
    try {
      const outcome = await runPayment({
        createOrder: () => api.createLiveOrder(session.id),
        verify: (r) => api.verifyLiveAccess(session.id, r),
        open: checkout.open,
        description: t('live.detail.payDescription', { title: session.title }),
        prefill: { name: user.name, contact: user.phone ?? '', email: user.email ?? '' },
      });
      if (outcome === 'paid') await load();
      else setError(t('live.detail.payCancelled'));
    } catch (e) {
      setError(errorMessage(e, t('live.detail.payFailed')));
    } finally {
      setPaying(false);
    }
  }

  // Reached by a link: nothing about the session is shown, including how to buy it.
  if (!canBuyLiveInApp && ready && session && !session.hasAccess) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: t('live.detail.title') }} />
        <EmptyState icon="radio-outline" title={t('live.detail.unavailableTitle')} text={t('live.detail.unavailableText')} />
      </View>
    );
  }

  if (!session || (!canBuyLiveInApp && !ready)) {
    return error ? (
      <Screen>
        <ErrorBox message={error} />
      </Screen>
    ) : (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: space.lg, gap: space.lg }}>
        <Skeleton height={210} radius={radius.lg} />
        <Skeleton height={150} radius={radius.lg} />
      </View>
    );
  }

  const isEnded = session.status === LiveSessionStatus.ENDED;
  const thumb = sizedImageUrl(session.thumbnailUrl);
  const showJoinBar = canBuyLiveInApp && !session.hasAccess && !isEnded;
  const countdown = !isLive && !isEnded ? timeUntil(session.scheduledAt) : '';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: isLive ? t('live.detail.titleLive') : t('live.detail.title') }} />
      {checkout.element}
      <Screen style={showJoinBar ? { paddingBottom: 120 } : undefined}>
        {canWatch ? (
          <View style={{ gap: space.sm }}>
            <View style={styles.playerWrap}>
              <LivePlayer url={session.playbackUrl!} />
            </View>
            {captionText ? (
              <Pressable
                onPress={() => {
                  if (langs.length < 2) return;
                  const i = langs.findIndex((l) => l.code === activeLang);
                  setLang(langs[(i + 1) % langs.length].code);
                }}
                style={styles.caption}
              >
                <View style={styles.captionHead}>
                  <View style={styles.ccTag}>
                    <Text style={styles.ccText}>CC</Text>
                  </View>
                  <Text style={styles.captionLang}>
                    {LIVE_CAPTION_LANGS.find((l) => l.code === activeLang)?.label}
                  </Text>
                  {langs.length > 1 ? (
                    <View style={styles.switchHint}>
                      <Ionicons name="swap-horizontal" size={13} color="#FFD9B8" />
                      <Text style={styles.switchText}>{t('live.detail.tapToSwitch')}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.captionText}>{captionText}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.posterWrap}>
            {thumb ? (
              <Image source={{ uri: thumb, headers: IMAGE_HEADERS }} style={styles.poster} contentFit="cover" transition={250} />
            ) : (
              <LinearGradient colors={gradients.dark} style={[styles.poster, styles.center]}>
                <Ionicons name="flame" size={52} color={colors.gold} />
              </LinearGradient>
            )}
            <LinearGradient colors={gradients.scrim} style={StyleSheet.absoluteFill} />
            <View style={styles.posterOverlay}>
              {isLive ? (
                <>
                  <Ionicons name="lock-closed" size={26} color="#fff" />
                  <Text style={styles.posterText}>{t('live.detail.joinToWatch')}</Text>
                </>
              ) : isEnded ? (
                <Text style={styles.posterText}>{t('live.detail.ended')}</Text>
              ) : (
                <>
                  <Text style={styles.posterLabel}>{t('live.detail.starts')}</Text>
                  <Text style={styles.posterCountdown}>{countdown || t('live.detail.soon')}</Text>
                </>
              )}
            </View>
          </View>
        )}

        <ErrorBox message={error} />

        <Card>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {isLive ? <Badge label={t('live.badges.live')} tone="live" dot /> : null}
            {isEnded ? <Badge label={t('live.badges.ended')} tone="muted" /> : null}
            {!isLive && !isEnded ? <Badge label={t('live.badges.upcoming')} tone="info" icon="time-outline" /> : null}
            {session.hasAccess ? <Badge label={t('live.badges.youJoined')} tone="success" icon="checkmark" /> : null}
          </View>
          <T variant="h1" style={{ marginTop: 4 }}>
            {session.title}
          </T>
          <InfoRow icon="person-circle-outline" label={t('live.detail.performedBy')} value={session.pandit?.displayName} />
          <InfoRow icon="flame-outline" label={t('live.detail.puja')} value={session.puja ? loc(session.puja, 'title') : undefined} />
          <InfoRow
            icon="calendar-outline"
            label={isEnded ? t('live.detail.endedLabel') : isLive ? t('live.detail.startedLabel') : t('live.detail.startsLabel')}
            value={formatDateTime(isEnded ? (session.endedAt ?? session.scheduledAt) : session.scheduledAt)}
          />
        </Card>

        {session.hasAccess && !canWatch && !isEnded ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={styles.iconCircle}>
              <Ionicons name="notifications-outline" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">{t('live.detail.allSetTitle')}</T>
              <T variant="caption">{t('live.detail.allSetText')}</T>
            </View>
          </Card>
        ) : null}

        {isEnded ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={styles.iconCircle}>
              <Ionicons name="heart-outline" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">{t('live.detail.thanksTitle')}</T>
              {canBuyLiveInApp ? <T variant="caption">{t('live.detail.thanksText')}</T> : null}
            </View>
          </Card>
        ) : null}

        {session.description ? (
          <Card>
            <T variant="h2">{t('live.detail.about')}</T>
            <T variant="body">{session.description}</T>
          </Card>
        ) : null}
      </Screen>

      {showJoinBar ? (
        <StickyFooter>
          <View style={{ flex: 1 }}>
            <T variant="caption">{session.joinPriceInr > 0 ? t('live.detail.offering') : t('live.detail.entry')}</T>
            <T variant="price" style={{ fontSize: 20 }}>
              {session.joinPriceInr > 0 ? formatInr(session.joinPriceInr) : t('live.badges.free')}
            </T>
          </View>
          <Button
            title={
              user
                ? session.joinPriceInr > 0
                  ? t('live.detail.payJoin')
                  : t('live.detail.joinNow')
                : t('live.detail.signInJoin')
            }
            icon={user ? 'radio' : 'log-in-outline'}
            loading={paying}
            onPress={join}
            style={{ flex: 1.4 }}
          />
        </StickyFooter>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  playerWrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  caption: { backgroundColor: '#1B120B', borderRadius: radius.md, padding: 14, gap: 8 },
  captionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ccTag: { backgroundColor: '#FFD9B8', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  ccText: { fontFamily: fonts.extrabold, fontSize: 10, color: '#1B120B' },
  captionLang: { fontFamily: fonts.bold, fontSize: 12, color: '#FFD9B8', flex: 1 },
  switchHint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  switchText: { fontFamily: fonts.medium, fontSize: 11, color: '#FFD9B8' },
  captionText: { fontFamily: fonts.medium, color: '#fff', fontSize: 16, lineHeight: 24 },
  posterWrap: { borderRadius: radius.lg, overflow: 'hidden' },
  poster: { width: '100%', aspectRatio: 16 / 9 },
  center: { alignItems: 'center', justifyContent: 'center' },
  posterOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6 },
  posterText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  posterLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.5, color: 'rgba(255,255,255,0.8)' },
  posterCountdown: { fontFamily: fonts.display, fontSize: 34, color: '#fff' },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
