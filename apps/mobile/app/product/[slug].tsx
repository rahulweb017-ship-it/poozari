import Ionicons from '@expo/vector-icons/Ionicons';
import type { Product } from '@poozari/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductImage } from '@/components/product-card';
import { MAX_PER_ORDER, QuantityStepper, StockBadge } from '@/components/shop-ui';
import { Badge, Button, Card, ErrorBox, IconButton, Skeleton, StickyFooter, T, type IconName } from '@/components/ui';
import { absoluteUrl, api, errorMessage, SITE_URL } from '@/lib/api';
import { useCurrency } from '@/lib/currency';
import { t as translate, useI18n } from '@/lib/i18n';
import { colors, fonts, gradients, radius, space } from '@/theme';

const ASSURANCES: { icon: IconName; title: 'assurance1Title' | 'assurance2Title' | 'assurance3Title'; text: 'assurance1Text' | 'assurance2Text' | 'assurance3Text' }[] = [
  { icon: 'leaf', title: 'assurance1Title', text: 'assurance1Text' },
  { icon: 'lock-closed', title: 'assurance2Title', text: 'assurance2Text' },
  { icon: 'cube', title: 'assurance3Title', text: 'assurance3Text' },
];

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useI18n();
  const { format } = useCurrency();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    api
      .getProduct(slug)
      .then(setProduct)
      .catch((e) => setError(errorMessage(e, translate('shop.product.errorLoad'))));
  }, [slug]);

  const images = useMemo(() => {
    if (!product) return [];
    const list = product.images.length ? product.images : product.imageUrl ? [product.imageUrl] : [];
    return list.length ? list : [''];
  }, [product]);

  const floatingNav = (
    <View style={[styles.nav, { top: insets.top + 8 }]}>
      <IconButton icon="arrow-back" onPress={() => router.back()} background="rgba(255,255,255,0.92)" />
      {product ? (
        <IconButton
          icon="share-social-outline"
          background="rgba(255,255,255,0.92)"
          onPress={() =>
            Share.share({ message: `${product.name} on Poozari: ${SITE_URL}/products/${product.slug}` }).catch(
              () => undefined,
            )
          }
        />
      ) : null}
    </View>
  );

  if (error && !product) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + 64, padding: space.lg, backgroundColor: colors.background }}>
        {floatingNav}
        <ErrorBox message={error} />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Skeleton height={width} radius={0} />
        <View style={{ padding: space.lg, gap: 12 }}>
          <Skeleton width="30%" height={14} />
          <Skeleton width="85%" height={28} />
          <Skeleton width="40%" height={20} />
          <Skeleton height={120} radius={radius.lg} style={{ marginTop: 12 }} />
        </View>
        {floatingNav}
      </View>
    );
  }

  const stock = Math.max(0, product.stockQuantity);
  const soldOut = stock <= 0 || !product.isActive;
  const max = Math.max(1, Math.min(stock, MAX_PER_ORDER));
  const qty = Math.min(quantity, max);
  const video = absoluteUrl(product.videoUrl);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        <View>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(uri, i) => `${i}-${uri}`}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => <ProductImage uri={item || null} style={{ width, height: width }} width={width} />}
          />
          <LinearGradient colors={gradients.scrim} style={styles.heroScrim} pointerEvents="none" />
          {images.length > 1 ? (
            <View style={styles.dots} pointerEvents="none">
              {images.map((_, i) => (
                <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
              ))}
            </View>
          ) : null}
          {images.length > 1 ? (
            <View style={styles.counter} pointerEvents="none">
              <Text style={styles.counterText}>{t('shop.product.imageCount', { n: index + 1, total: images.length })}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.sheet}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {product.category ? <Badge label={product.category} icon="pricetag" tone="accent" /> : null}
            <StockBadge stock={product.isActive ? stock : 0} />
          </View>
          <T variant="display">{product.name}</T>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{format(product.priceInr)}</Text>
            <T variant="caption">{t('shop.product.inclusiveTaxes')}</T>
          </View>
          <View style={styles.inline}>
            <Ionicons name="car-outline" size={16} color={colors.success} />
            <T variant="caption" color={colors.success} style={{ fontFamily: fonts.semibold }}>
              {t('shop.product.freeDelivery')}
            </T>
          </View>
          {video ? (
            <Button
              title={t('shop.product.watchVideo')}
              icon={/youtu\.?be/i.test(video) ? 'logo-youtube' : 'play-circle-outline'}
              variant="outline"
              size="md"
              style={{ alignSelf: 'flex-start', marginTop: 4 }}
              onPress={() => Linking.openURL(video).catch(() => undefined)}
            />
          ) : null}
        </View>

        <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
          <Card>
            <T variant="h2">{t('shop.product.about')}</T>
            <T variant="body">{product.description || t('shop.product.fallbackDescription')}</T>
          </Card>

          <Card>
            <T variant="h2" style={{ marginBottom: 4 }}>
              {t('shop.product.assurancesTitle')}
            </T>
            {ASSURANCES.map((a) => (
              <View key={a.title} style={styles.assurance}>
                <View style={styles.assuranceIcon}>
                  <Ionicons name={a.icon} size={17} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="h3">{t(`shop.product.${a.title}`)}</T>
                  <T variant="caption">{t(`shop.product.${a.text}`)}</T>
                </View>
              </View>
            ))}
          </Card>

          {!soldOut ? (
            <T variant="caption" center>
              {t('shop.product.available', { count: stock })} · {t('shop.product.maxPerOrder', { n: MAX_PER_ORDER })}
            </T>
          ) : null}
        </View>
      </ScrollView>

      {floatingNav}

      <StickyFooter>
        {soldOut ? (
          <Button title={t('shop.product.soldOut')} icon="close-circle-outline" disabled style={{ flex: 1 }} />
        ) : (
          <>
            <QuantityStepper value={qty} max={max} onChange={setQuantity} />
            <View style={{ flex: 1 }}>
              <T variant="caption" numberOfLines={1}>
                {t('shop.product.orderTotal')}
              </T>
              <T variant="price" style={{ fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>
                {format(product.priceInr * qty)}
              </T>
            </View>
            <Button
              title={t('shop.product.buyNow')}
              iconRight="arrow-forward"
              size="md"
              onPress={() => router.push(`/checkout/${product.slug}?quantity=${qty}`)}
            />
          </>
        )}
      </StickyFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between' },
  heroScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 110 },
  dots: { position: 'absolute', bottom: 40, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotActive: { width: 20, backgroundColor: '#fff' },
  counter: {
    position: 'absolute',
    right: space.lg,
    bottom: 36,
    backgroundColor: 'rgba(30,16,6,0.55)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
  sheet: {
    marginTop: -24,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    paddingTop: space.xl,
    gap: 10,
  },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  price: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.accent },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  assurance: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  assuranceIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
