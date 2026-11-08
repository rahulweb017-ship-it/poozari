import Ionicons from '@expo/vector-icons/Ionicons';
import type { Puja } from '@poozari/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { T } from './ui';
import { absoluteUrl, IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { useCurrency } from '@/lib/currency';
import { useI18n } from '@/lib/i18n';
import { LOCATION_ICONS, locationLabel } from '@/lib/labels';
import { colors, fonts, gradients, radius, shadow } from '@/theme';

export function PujaImage({ uri, style, width }: { uri?: string; style: object; width?: number }) {
  if (!uri) {
    return (
      <LinearGradient colors={gradients.brandSoft} style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name="flame" size={42} color={colors.accent} />
      </LinearGradient>
    );
  }
  return <Image source={{ uri: sizedImageUrl(uri, width), headers: IMAGE_HEADERS }} style={style} contentFit="cover" cachePolicy="memory-disk" transition={250} />;
}

/** Full-width card for the main puja list. */
export function PujaCard({ puja }: { puja: Puja }) {
  const { t, loc } = useI18n();
  const { format } = useCurrency();
  const summary = loc(puja, 'summary');
  const place = puja.temple?.name ?? puja.city?.name;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
      onPress={() => router.push(`/puja/${puja.slug}`)}
    >
      <View>
        <PujaImage uri={absoluteUrl(puja.imageUrl)} style={styles.image} />
        <LinearGradient colors={gradients.scrim} style={styles.scrim} />
        <View style={styles.topRow}>
          <View style={styles.glassBadge}>
            <Ionicons name={LOCATION_ICONS[puja.locationType]} size={12} color="#fff" />
            <Text style={styles.glassText}>{locationLabel(puja.locationType)}</Text>
          </View>
          {puja.rating ? (
            <View style={[styles.glassBadge, { backgroundColor: 'rgba(255,255,255,0.92)' }]}>
              <Ionicons name="star" size={12} color={colors.gold} />
              <Text style={[styles.glassText, { color: colors.foreground }]}>{puja.rating.toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
        {place ? (
          <View style={styles.placeRow}>
            <Ionicons name="location" size={13} color="#fff" />
            <Text style={styles.place} numberOfLines={1}>
              {place}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 16, gap: 6 }}>
        <T variant="h2" numberOfLines={2}>
          {loc(puja, 'title')}
        </T>
        {summary ? (
          <T variant="body" numberOfLines={2} style={{ fontSize: 13 }}>
            {summary}
          </T>
        ) : null}
        <View style={styles.footer}>
          <View>
            <T variant="caption">{t('puja.card.startingFrom')}</T>
            <T variant="price" style={{ fontSize: 18 }}>
              {format(puja.startingPriceInr)}
            </T>
          </View>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
            <Text style={styles.ctaText}>{t('puja.card.book')}</Text>
            <Ionicons name="arrow-forward" size={15} color="#fff" />
          </LinearGradient>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact card for horizontal carousels. */
export function PujaTile({ puja }: { puja: Puja }) {
  const { loc } = useI18n();
  const { format } = useCurrency();
  return (
    <Pressable
      style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }] }]}
      onPress={() => router.push(`/puja/${puja.slug}`)}
    >
      <PujaImage uri={absoluteUrl(puja.imageUrl)} style={styles.tileImage} width={190} />
      <View style={{ padding: 12, gap: 4 }}>
        <T variant="h3" numberOfLines={2} style={{ minHeight: 42 }}>
          {loc(puja, 'title')}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T variant="price" style={{ fontSize: 15 }}>
            {format(puja.startingPriceInr)}
          </T>
          {puja.rating ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Ionicons name="star" size={12} color={colors.gold} />
              <T variant="caption" color={colors.foreground}>
                {puja.rating.toFixed(1)}
              </T>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  image: { width: '100%', height: 180 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 },
  topRow: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  glassBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(30,16,6,0.55)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  glassText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
  placeRow: { position: 'absolute', left: 14, bottom: 12, right: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  place: { fontFamily: fonts.semibold, fontSize: 13, color: '#fff', flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 },
  ctaText: { fontFamily: fonts.bold, fontSize: 13, color: '#fff' },
  tile: { width: 190, backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  tileImage: { width: '100%', height: 120 },
});
