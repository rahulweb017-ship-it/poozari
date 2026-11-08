import Ionicons from '@expo/vector-icons/Ionicons';
import type { Product } from '@poozari/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ImageStyle } from 'react-native';
import { StockBadge } from './shop-ui';
import { T } from './ui';
import { IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { useCurrency } from '@/lib/currency';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, gradients, radius, shadow } from '@/theme';

/** Product photo with a soft placeholder when the product has no image. */
export function ProductImage({
  uri,
  style,
  width,
}: {
  uri?: string | null;
  style: StyleProp<ImageStyle>;
  /** On-screen width in dp, used to request a right-sized image. */
  width?: number;
}) {
  const src = sizedImageUrl(uri, width);
  if (!src) {
    return (
      <LinearGradient colors={gradients.brandSoft} style={[style as object, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name="basket-outline" size={36} color={colors.accent} />
      </LinearGradient>
    );
  }
  return <Image source={{ uri: src, headers: IMAGE_HEADERS }} style={style} contentFit="cover" cachePolicy="memory-disk" transition={250} />;
}

/** Grid card for the shop: half the screen width, used with numColumns={2}. */
export function ProductCard({ product }: { product: Product }) {
  const { t } = useI18n();
  const { format } = useCurrency();
  const soldOut = product.stockQuantity <= 0;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }] }]}
      onPress={() => router.push(`/product/${product.slug}`)}
    >
      <View>
        <ProductImage uri={product.imageUrl ?? product.images[0]} style={[styles.image, soldOut && { opacity: 0.6 }]} width={200} />
        <View style={styles.stock}>
          <StockBadge stock={product.stockQuantity} />
        </View>
        {product.videoUrl ? (
          <View style={styles.video}>
            <Ionicons name="play" size={12} color="#fff" />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        {product.category ? (
          <Text style={styles.category} numberOfLines={1}>
            {product.category}
          </Text>
        ) : null}
        <T variant="h3" numberOfLines={2} style={{ minHeight: 42 }}>
          {product.name}
        </T>
        <T variant="caption" numberOfLines={2} style={{ minHeight: 34 }}>
          {product.description || t('shop.product.fallbackDescription')}
        </T>
        <View style={styles.footer}>
          <T variant="price">{format(product.priceInr)}</T>
          <View style={[styles.go, soldOut && { backgroundColor: colors.line }]}>
            <Ionicons name="arrow-forward" size={14} color={soldOut ? colors.muted : '#fff'} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  image: { width: '100%', aspectRatio: 1 },
  stock: { position: 'absolute', left: 10, top: 10 },
  video: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(30,16,6,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 12, gap: 4 },
  category: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.accent,
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  go: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
