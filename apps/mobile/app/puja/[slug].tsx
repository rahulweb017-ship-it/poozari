import Ionicons from '@expo/vector-icons/Ionicons';
import type { Puja } from '@poozari/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PujaImage } from '@/components/puja-card';
import { Badge, Button, Card, ErrorBox, IconButton, Skeleton, StickyFooter, T, type IconName } from '@/components/ui';
import type { MessageKey } from '@/i18n';
import { absoluteUrl, api, errorMessage, SITE_URL } from '@/lib/api';
import { useCurrency } from '@/lib/currency';
import { useI18n } from '@/lib/i18n';
import { LOCATION_ICONS, locationLabel } from '@/lib/labels';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

const STEPS: { icon: IconName; title: MessageKey; text: MessageKey }[] = [
  { icon: 'calendar', title: 'puja.steps.step1Title', text: 'puja.steps.step1Text' },
  { icon: 'person', title: 'puja.steps.step2Title', text: 'puja.steps.step2Text' },
  { icon: 'flame', title: 'puja.steps.step3Title', text: 'puja.steps.step3Text' },
  { icon: 'videocam', title: 'puja.steps.step4Title', text: 'puja.steps.step4Text' },
];

export default function PujaDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { t, loc, locList } = useI18n();
  const { format } = useCurrency();
  const [puja, setPuja] = useState<Puja | null>(null);
  const [packageId, setPackageId] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    api
      .getPuja(slug)
      .then((p) => {
        setPuja(p);
        setPackageId(p.packages[0]?.id ?? '');
      })
      .catch((e) => setError(errorMessage(e, t('puja.detail.loadError'))));
  }, [slug]);

  const floatingNav = (
    <View style={[styles.nav, { top: insets.top + 8 }]}>
      <IconButton icon="arrow-back" onPress={() => router.back()} background="rgba(255,255,255,0.92)" />
      {puja ? (
        <IconButton
          icon="share-social-outline"
          background="rgba(255,255,255,0.92)"
          onPress={() =>
            Share.share({
              message: t('puja.detail.shareMessage', { title: loc(puja, 'title'), url: `${SITE_URL}/puja/${puja.slug}` }),
            }).catch(() => undefined)
          }
        />
      ) : null}
    </View>
  );

  if (error && !puja) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + 64, padding: space.lg, backgroundColor: colors.background }}>
        {floatingNav}
        <ErrorBox message={error} />
      </View>
    );
  }

  if (!puja) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Skeleton height={300} radius={0} />
        <View style={{ padding: space.lg, gap: 12 }}>
          <Skeleton width="30%" height={14} />
          <Skeleton width="85%" height={28} />
          <Skeleton width="60%" height={14} />
          <Skeleton height={120} radius={radius.lg} style={{ marginTop: 12 }} />
        </View>
        {floatingNav}
      </View>
    );
  }

  const pkg = puja.packages.find((p) => p.id === packageId);
  const place = [puja.temple?.name, puja.city?.name].filter(Boolean).join(', ');
  const tags = [...(puja.deities ?? []), ...(puja.benefits ?? [])].slice(0, 6);
  const title = loc(puja, 'title');
  const summary = loc(puja, 'summary');
  const description = loc(puja, 'description');
  const features = locList(puja, 'features');
  const longDescription = description.length > 260;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View>
          <PujaImage uri={absoluteUrl(puja.imageUrl)} style={styles.hero} />
          <LinearGradient colors={gradients.scrim} style={styles.heroScrim} />
        </View>

        <View style={styles.sheet}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Badge label={locationLabel(puja.locationType)} icon={LOCATION_ICONS[puja.locationType]} tone="accent" />
            {puja.rating ? (
              <Badge label={t('puja.detail.reviews', { rating: puja.rating.toFixed(1), n: puja.reviewCount ?? 0 })} icon="star" tone="warning" />
            ) : null}
          </View>
          <T variant="display">{title}</T>
          {place ? (
            <View style={styles.inline}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <T variant="body">{place}</T>
            </View>
          ) : null}
          {summary ? <T variant="body">{summary}</T> : null}
          {tags.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {tags.map((tag) => (
                <View key={tag.id} style={styles.tag}>
                  <Text style={styles.tagText}>{tag.name}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
          {features.length ? (
            <Card>
              <T variant="h2" style={{ marginBottom: 4 }}>
                {t('puja.detail.whatYouGet')}
              </T>
              {features.map((f) => (
                <View key={f} style={styles.feature}>
                  <View style={styles.check}>
                    <Ionicons name="checkmark" size={13} color={colors.success} />
                  </View>
                  <T variant="body" style={{ flex: 1 }}>
                    {f}
                  </T>
                </View>
              ))}
            </Card>
          ) : null}

          <View style={{ gap: space.md }}>
            <T variant="h2">{t('puja.detail.choosePackage')}</T>
            {puja.packages.map((p) => {
              const active = p.id === packageId;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setPackageId(p.id)}
                  style={[styles.pkg, active && styles.pkgActive]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <Ionicons
                      name={active ? 'radio-button-on' : 'radio-button-off'}
                      size={22}
                      color={active ? colors.accent : colors.placeholder}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <T variant="h3">{loc(p, 'name')}</T>
                      {loc(p, 'description') ? <T variant="caption">{loc(p, 'description')}</T> : null}
                    </View>
                    <T variant="price">{format(p.priceInr)}</T>
                  </View>
                  {active && p.inclusions.length ? (
                    <View style={styles.inclusions}>
                      {p.inclusions.map((inc) => (
                        <View key={inc} style={styles.inline}>
                          <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                          <T variant="body" style={{ flex: 1, fontSize: 13 }}>
                            {inc}
                          </T>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <Card style={{ gap: space.md }}>
            <View style={styles.ask}>
              <View style={styles.askIcon}>
                <Ionicons name="chatbubbles-outline" size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="h3">{t('puja.detail.askTitle')}</T>
                <T variant="caption">{t('puja.detail.askText')}</T>
              </View>
            </View>
            <Button
              title={t('puja.detail.askAction')}
              variant="outline"
              size="md"
              icon="help-circle-outline"
              onPress={() => router.push(`/enquiry?puja=${encodeURIComponent(puja.slug)}`)}
            />
          </Card>

          {description ? (
            <Card>
              <T variant="h2">{t('puja.detail.about')}</T>
              <T variant="body" numberOfLines={expanded ? undefined : 6}>
                {description}
              </T>
              {longDescription ? (
                <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={6}>
                  <T variant="bodyStrong" color={colors.accent}>
                    {expanded ? t('puja.detail.showLess') : t('puja.detail.readMore')}
                  </T>
                </Pressable>
              ) : null}
            </Card>
          ) : null}

          <Card>
            <T variant="h2" style={{ marginBottom: 4 }}>
              {t('puja.detail.howItWorks')}
            </T>
            {STEPS.map((s, i) => (
              <View key={s.title} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ alignItems: 'center' }}>
                  <View style={styles.stepIcon}>
                    <Ionicons name={s.icon} size={16} color="#fff" />
                  </View>
                  {i < STEPS.length - 1 ? <View style={styles.stepLine} /> : null}
                </View>
                <View style={{ flex: 1, paddingBottom: i < STEPS.length - 1 ? 14 : 0 }}>
                  <T variant="h3">{t(s.title)}</T>
                  <T variant="caption">{t(s.text)}</T>
                </View>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>

      {floatingNav}

      {pkg ? (
        <StickyFooter>
          <View style={{ flex: 1 }}>
            <T variant="caption" numberOfLines={1}>
              {loc(pkg, 'name')}
            </T>
            <T variant="price" style={{ fontSize: 20 }}>
              {format(pkg.priceInr)}
            </T>
          </View>
          <Button
            title={t('puja.detail.bookNow')}
            iconRight="arrow-forward"
            style={{ flex: 1.3 }}
            onPress={() => router.push(`/book/${puja.slug}?packageId=${pkg.id}`)}
          />
        </StickyFooter>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between' },
  hero: { width: '100%', height: 300 },
  heroScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
  sheet: {
    marginTop: -28,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    paddingTop: space.xl,
    gap: 10,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  askIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: { backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 3 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.successSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  pkg: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: space.lg,
    gap: 12,
    ...shadow.card,
  },
  pkgActive: { borderColor: colors.accent, backgroundColor: '#FFFBF7' },
  inclusions: { gap: 6, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, marginLeft: 34 },
  stepIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, backgroundColor: colors.accentSoft, marginVertical: 2 },
});
