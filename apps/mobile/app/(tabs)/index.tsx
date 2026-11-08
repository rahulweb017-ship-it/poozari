import Ionicons from '@expo/vector-icons/Ionicons';
import { LiveSessionStatus, PujaLocationType, type LiveSession, type Puja } from '@poozari/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ExploreGrid } from '@/components/explore-grid';
import { PujaCard, PujaTile } from '@/components/puja-card';
import {
  Chip,
  EmptyState,
  ErrorBox,
  GradientHeader,
  IconButton,
  SectionHeader,
  SkeletonList,
  T,
  type IconName,
} from '@/components/ui';
import { api, errorMessage, IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { greeting, LOCATION_ICONS, locationLabel } from '@/lib/labels';
import { canBuyLiveInApp } from '@/lib/live';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

const LOCATIONS = [PujaLocationType.HOME, PujaLocationType.TEMPLE, PujaLocationType.TEERTH, PujaLocationType.DIGITAL];

const TRUST: { icon: IconName; title: MessageKey; text: MessageKey }[] = [
  { icon: 'shield-checkmark', title: 'home.trust.verifiedTitle', text: 'home.trust.verifiedText' },
  { icon: 'lock-closed', title: 'home.trust.secureTitle', text: 'home.trust.secureText' },
  { icon: 'videocam', title: 'home.trust.videoTitle', text: 'home.trust.videoText' },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [pujas, setPujas] = useState<Puja[] | null>(null);
  const [live, setLive] = useState<LiveSession[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PujaLocationType | ''>('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  // Where the joined list is shown instead of the public one, it depends on who is signed in.
  const joinedLiveUser = canBuyLiveInApp ? null : (user?.id ?? null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [list, liveNow] = await Promise.all([
        api.listPujas(),
        (canBuyLiveInApp
          ? api.listLiveSessions('live')
          : joinedLiveUser
            ? api.myLiveSessions().then((all) => all.filter((s) => s.status === LiveSessionStatus.LIVE))
            : Promise.resolve([])
        ).catch(() => [] as LiveSession[]),
      ]);
      setPujas(list.filter((p) => p.isActive !== false));
      setLive(liveNow);
    } catch (e) {
      setError(errorMessage(e, t('home.errors.load')));
      setPujas((p) => p ?? []);
    }
  }, [joinedLiveUser]);

  useEffect(() => {
    load();
  }, [load]);

  const searching = Boolean(query.trim() || filter);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (pujas ?? []).filter(
      (p) =>
        (!filter || p.locationType === filter) &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          p.titleHi?.toLowerCase().includes(q) ||
          p.summary?.toLowerCase().includes(q) ||
          p.summaryHi?.toLowerCase().includes(q) ||
          p.temple?.name.toLowerCase().includes(q) ||
          p.city?.name.toLowerCase().includes(q) ||
          p.deities?.some((d) => d.name.toLowerCase().includes(q))),
    );
  }, [pujas, query, filter]);

  const popular = useMemo(
    () =>
      [...(pujas ?? [])]
        .sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, 8),
    [pujas],
  );

  // Built per render so the labels follow the current language.
  const filters: { value: PujaLocationType | ''; label: string; icon: IconName }[] = [
    { value: '', label: t('home.filters.all'), icon: 'apps' },
    ...LOCATIONS.map((v) => ({ value: v, label: locationLabel(v), icon: LOCATION_ICONS[v] })),
  ];

  const firstName = user?.name?.split(' ')[0];

  const header = (
    <View>
      <GradientHeader>
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hello}>
              {greeting()}
              {firstName ? `, ${firstName}` : ''} 🙏
            </Text>
            <Text style={styles.heroTitle}>{t('home.hero.title')}</Text>
          </View>
          <Pressable
            onPress={() => setLang(lang === 'hi' ? 'en' : 'hi')}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={lang === 'hi' ? t('home.hero.switchToEn') : t('home.hero.switchToHi')}
            style={({ pressed }) => [styles.langToggle, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="language" size={15} color="#fff" />
            <Text style={styles.langToggleText}>{lang === 'hi' ? 'EN' : 'अ'}</Text>
          </Pressable>
          <IconButton
            icon="notifications-outline"
            color="#fff"
            background="rgba(255,255,255,0.18)"
            badge={live.length > 0}
            onPress={() => router.push('/(tabs)/live')}
          />
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={19} color={colors.muted} />
          <TextInput
            placeholder={t('home.hero.search')}
            placeholderTextColor={colors.placeholder}
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color={colors.placeholder} />
            </Pressable>
          ) : null}
        </View>
      </GradientHeader>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg, paddingTop: space.lg }}
      >
        {filters.map((f) => (
          <Chip key={f.value || 'all'} label={f.label} icon={f.icon} active={f.value === filter} onPress={() => setFilter(f.value)} />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.lg }}>
        <ErrorBox message={error} />

        {!searching && live[0] ? <LiveNowCard session={live[0]} /> : null}

        {!searching ? (
          <View style={styles.trust}>
            {TRUST.map((item, i) => (
              <View key={item.title} style={[styles.trustItem, i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.line }]}>
                <Ionicons name={item.icon} size={20} color={colors.accent} />
                <Text style={styles.trustTitle}>{t(item.title)}</Text>
                <T variant="caption" style={{ fontSize: 11 }}>
                  {t(item.text)}
                </T>
              </View>
            ))}
          </View>
        ) : null}

        {!searching ? <ExploreGrid /> : null}
      </View>

      {!searching && pujas && popular.length > 2 ? (
        <View style={{ paddingTop: space.xl, gap: space.md }}>
          <View style={{ paddingHorizontal: space.lg }}>
            <SectionHeader title={t('home.sections.popularTitle')} subtitle={t('home.sections.popularSubtitle')} />
          </View>
          <FlatList
            horizontal
            data={popular}
            keyExtractor={(p) => `pop-${p.id}`}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: 8 }}
            renderItem={({ item }) => <PujaTile puja={item} />}
          />
        </View>
      ) : null}

      <View style={{ paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.md }}>
        <SectionHeader
          title={
            searching
              ? t(visible.length === 1 ? 'home.sections.resultOne' : 'home.sections.resultMany', { n: visible.length })
              : t('home.sections.allTitle')
          }
          subtitle={searching ? undefined : t('home.sections.allSubtitle')}
          action={searching ? t('common.actions.clear') : undefined}
          onAction={() => {
            setQuery('');
            setFilter('');
          }}
        />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={pujas ? visible : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View style={{ height: space.lg }} />}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.lg }}>
            <PujaCard puja={item} />
          </View>
        )}
        ListEmptyComponent={
          pujas ? (
            <EmptyState
              icon="search"
              title={t('home.empty.title')}
              text={t('home.empty.text')}
              action={t('home.empty.action')}
              onAction={() => {
                setQuery('');
                setFilter('');
              }}
            />
          ) : (
            <SkeletonList count={2} />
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function LiveNowCard({ session }: { session: LiveSession }) {
  const { t } = useI18n();
  const thumb = sizedImageUrl(session.thumbnailUrl, 74);
  return (
    <Pressable onPress={() => router.push(`/live/${session.id}`)} style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
      <LinearGradient colors={gradients.dark} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.live}>
        {thumb ? (
          <Image source={{ uri: thumb, headers: IMAGE_HEADERS }} style={styles.liveThumb} contentFit="cover" />
        ) : (
          <View style={[styles.liveThumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' }]}>
            <Ionicons name="radio" size={28} color="#fff" />
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>{t('home.live.badge')}</Text>
          </View>
          <Text style={styles.liveTitle} numberOfLines={2}>
            {session.title}
          </Text>
          <Text style={styles.liveSub}>{canBuyLiveInApp ? t('home.live.join') : t('live.list.watchNow')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#fff" />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: space.md },
  hello: { fontFamily: fonts.semibold, fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  heroTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: '#fff', marginTop: 4 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    marginTop: space.lg,
    ...shadow.raised,
  },
  langToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    minWidth: 40,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
  },
  langToggleText: { fontFamily: fonts.bold, fontSize: 13, color: '#fff' },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.foreground, paddingVertical: 13 },
  trust: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 14, ...shadow.card },
  trustItem: { flex: 1, alignItems: 'center', gap: 3 },
  trustTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.foreground, marginTop: 2 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius.lg, padding: 12 },
  liveThumb: { width: 74, height: 74, borderRadius: radius.md },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: colors.live,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  liveBadgeText: { fontFamily: fonts.extrabold, fontSize: 10, color: '#fff', letterSpacing: 0.8 },
  liveTitle: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  liveSub: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.7)' },
});
