import { formatInr, LIVE_CAPTION_LANGS, LiveSessionStatus, type LiveCaptionLang, type LiveSession } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  InfoBox,
  Input,
  Ionicons,
  SkeletonList,
  T,
  type IconName,
} from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/labels';
import { colors, fonts, radius, space } from '@/theme';

type Translations = Partial<Record<LiveCaptionLang, string>>;

/** Common puja captions, pre-translated so the pandit can show one with a single tap mid-ceremony. Same set as the website. */
const PRESETS: { label: string; translations: Translations }[] = [
  {
    label: 'Om Namah Shivaya',
    translations: {
      sa: 'ॐ नमः शिवाय',
      hi: 'ॐ नमः शिवाय — भगवान शिव को साष्टांग प्रणाम',
      en: 'Om Namah Shivaya — Salutations to Lord Shiva',
    },
  },
  {
    label: 'Gayatri Mantra',
    translations: {
      sa: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्',
      hi: 'हे भगवन्! हम आपके दिव्य तेज का ध्यान करते हैं; हमारी बुद्धि को सन्मार्ग पर प्रेरित करें',
      en: 'We meditate on the divine light of the Sun; may it guide our intellect.',
    },
  },
  {
    label: 'Maha Mrityunjaya',
    translations: {
      sa: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्',
      hi: 'हम त्रिनेत्रधारी भगवान शिव की उपासना करते हैं; वे हमें मृत्यु से मुक्त कर अमृतत्व दें',
      en: 'We worship the three-eyed Lord Shiva; may He free us from death for immortality.',
    },
  },
  {
    label: 'Sankalp',
    translations: {
      sa: 'अद्य शुभतिथौ श्रीमहाविष्णोः प्रीत्यर्थं पूजां करिष्ये',
      hi: 'आज के शुभ दिन, भगवान की प्रसन्नता हेतु हम यह पूजा कर रहे हैं',
      en: 'On this auspicious day we perform this pooja for the Lord’s blessings.',
    },
  },
  {
    label: 'Aarti',
    translations: {
      sa: 'ॐ जय जगदीश हरे',
      hi: 'ॐ जय जगदीश हरे — आरती के साथ पूजा सम्पन्न',
      en: 'Om Jai Jagdish Hare — the aarti concludes the pooja.',
    },
  },
  {
    label: 'Shanti Path',
    translations: {
      sa: 'ॐ द्यौः शान्तिः अन्तरिक्षं शान्तिः पृथिवी शान्तिः',
      hi: 'ॐ शान्तिः शान्तिः शान्तिः — सभी पर शान्ति और आशीर्वाद',
      en: 'Om Shanti Shanti Shanti — peace and blessings to all.',
    },
  },
];

const STATUS_ORDER: Record<string, number> = {
  [LiveSessionStatus.LIVE]: 0,
  [LiveSessionStatus.SCHEDULED]: 1,
  [LiveSessionStatus.ENDED]: 2,
};

export default function PanditLiveScreen() {
  const { t } = useI18n();
  const [sessions, setSessions] = useState<LiveSession[] | null>(null);
  const [urlDraft, setUrlDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const rows = await api.panditLiveSessions();
      setSessions([...rows].sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3)));
    } catch (e) {
      setError(errorMessage(e, t('pandit.live.loadFailed')));
      setSessions((s) => s ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function goLive(s: LiveSession) {
    setBusy(s.id);
    setError('');
    try {
      await api.panditGoLive(s.id, (urlDraft[s.id] ?? s.playbackUrl ?? '').trim() || undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await load();
    } catch (e) {
      setError(errorMessage(e, t('pandit.live.goLiveFailed')));
    } finally {
      setBusy(null);
    }
  }

  function end(s: LiveSession) {
    Alert.alert(t('pandit.live.endTitle'), t('pandit.live.endText'), [
      { text: t('common.actions.cancel'), style: 'cancel' },
      {
        text: t('pandit.live.end'),
        style: 'destructive',
        onPress: async () => {
          setBusy(s.id);
          setError('');
          try {
            await api.panditEndLive(s.id);
            await load();
          } catch (e) {
            setError(errorMessage(e, t('pandit.live.endFailed')));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!sessions) return <SkeletonList count={2} image={false} />;

  return (
    <FlatList
      data={sessions}
      keyExtractor={(s) => s.id}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      ListHeaderComponent={
        <View style={{ gap: space.md }}>
          <T variant="body">{t('pandit.live.subtitle')}</T>
          <ErrorBox message={error} />
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="radio-outline" title={t('pandit.live.emptyTitle')} text={t('pandit.live.emptyText')} />
      }
      renderItem={({ item: s }) => (
        <Card style={{ gap: space.md }}>
          <View style={styles.head}>
            <T variant="h3" style={{ flex: 1 }}>
              {s.title}
            </T>
            {s.status === LiveSessionStatus.LIVE ? (
              <Badge label={t('pandit.live.isLive')} tone="live" dot />
            ) : s.status === LiveSessionStatus.SCHEDULED ? (
              <Badge label={t('pandit.live.scheduled')} tone="info" />
            ) : (
              <Badge label={t('pandit.live.ended')} tone="muted" />
            )}
          </View>

          <View style={{ gap: 6 }}>
            <Meta icon="calendar-outline" text={formatDateTime(s.scheduledAt)} />
            <Meta icon="flame-outline" text={s.puja?.title} />
            <Meta icon="cash-outline" text={t('pandit.live.joinFee', { amount: formatInr(s.joinPriceInr) })} />
            {typeof s.viewerCount === 'number' ? (
              <Meta icon="eye-outline" text={t('pandit.live.watching', { n: s.viewerCount })} />
            ) : null}
          </View>

          {s.status === LiveSessionStatus.SCHEDULED ? (
            <>
              <Input
                label={t('pandit.live.urlLabel')}
                icon="link-outline"
                placeholder="https://…/index.m3u8"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                value={urlDraft[s.id] ?? s.playbackUrl ?? ''}
                onChangeText={(v) => setUrlDraft((d) => ({ ...d, [s.id]: v }))}
                hint={t('pandit.live.urlHint')}
              />
              <Button title={t('pandit.live.goLive')} icon="radio" loading={busy === s.id} onPress={() => goLive(s)} />
            </>
          ) : null}

          {s.status === LiveSessionStatus.LIVE ? (
            <>
              <View style={styles.liveBanner}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{t('pandit.live.youAreLive')}</Text>
              </View>
              <CaptionControls sessionId={s.id} />
              <Button
                title={t('pandit.live.end')}
                icon="stop-circle-outline"
                variant="outline"
                loading={busy === s.id}
                onPress={() => end(s)}
              />
            </>
          ) : null}

          <Pressable onPress={() => router.push(`/live/${s.id}`)} style={styles.link} hitSlop={6}>
            <Text style={styles.linkText}>{t('pandit.live.viewPublic')}</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.accent} />
          </Pressable>
        </Card>
      )}
    />
  );
}

function Meta({ icon, text }: { icon: IconName; text?: string | null }) {
  if (!text) return null;
  return (
    <View style={styles.head}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <T variant="body" style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

function CaptionControls({ sessionId }: { sessionId: string }) {
  const { t } = useI18n();
  const [texts, setTexts] = useState<Record<LiveCaptionLang, string>>({ sa: '', hi: '', en: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function push(translations: Translations) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api.panditPushLiveCaption(sessionId, translations);
      Haptics.selectionAsync().catch(() => undefined);
      setMsg(t('pandit.live.captionPushed'));
      setTexts({ sa: '', hi: '', en: '' });
    } catch (e) {
      setErr(errorMessage(e, t('pandit.live.captionFailed')));
    } finally {
      setBusy(false);
    }
  }

  const hasAny = Boolean(texts.sa.trim() || texts.hi.trim() || texts.en.trim());

  return (
    <View style={styles.captions}>
      <View style={styles.head}>
        <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.accent} />
        <T variant="h3" style={{ flex: 1 }}>
          {t('pandit.live.captionsTitle')}
        </T>
      </View>
      <T variant="caption">{t('pandit.live.captionsHint')}</T>
      <ErrorBox message={err} />
      <InfoBox message={msg} />

      <View style={styles.presets}>
        {PRESETS.map((p) => (
          <Pressable
            key={p.label}
            disabled={busy}
            onPress={() => push(p.translations)}
            style={({ pressed }) => [styles.preset, (pressed || busy) && { opacity: 0.6 }]}
          >
            <Text style={styles.presetText}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {LIVE_CAPTION_LANGS.map((l) => (
        <Input
          key={l.code}
          placeholder={t('pandit.live.captionPlaceholder', { language: l.label })}
          value={texts[l.code]}
          onChangeText={(v) => setTexts((prev) => ({ ...prev, [l.code]: v }))}
        />
      ))}

      <Button
        title={t('pandit.live.captionPush')}
        icon="megaphone-outline"
        size="md"
        variant="secondary"
        disabled={!hasAny}
        loading={busy}
        onPress={() => push(texts)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.live,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  liveText: { fontFamily: fonts.bold, fontSize: 12, color: '#fff' },
  captions: {
    gap: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: space.md,
  },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: {
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#fff',
  },
  presetText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accent },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  linkText: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent },
});
