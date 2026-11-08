import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Skeleton, T, type IconName } from './ui';
import { IMAGE_HEADERS, sizedImageUrl } from '@/lib/api';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

/** Soft saffron intro panel at the top of a browse section. */
export function BrowseIntro({
  pill,
  title,
  lead,
  icon,
}: {
  pill: string;
  title: string;
  lead?: string;
  icon: IconName;
}) {
  return (
    <LinearGradient colors={gradients.brandSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.intro}>
      <View style={styles.introIcon}>
        <Ionicons name={icon} size={22} color="#fff" />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.pill}>{pill}</Text>
        <T variant="h1">{title}</T>
        {lead ? <T variant="body">{lead}</T> : null}
      </View>
    </LinearGradient>
  );
}

/** Rounded search field used by the browse lists. */
export function BrowseSearch({
  value,
  onChange,
  placeholder,
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.search, style]}>
      <Ionicons name="search" size={18} color={colors.muted} />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        style={styles.searchInput}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={colors.placeholder} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Image with a gradient-and-icon fallback when there is no picture. */
export function BrowseImage({
  uri,
  icon,
  style,
  iconSize = 34,
  width,
}: {
  uri?: string;
  icon: IconName;
  style: StyleProp<ViewStyle>;
  iconSize?: number;
  /** On-screen width in dp, used to request a right-sized image. */
  width?: number;
}) {
  if (!uri) {
    return (
      <LinearGradient colors={gradients.brandSoft} style={[style, styles.fallback]}>
        <Ionicons name={icon} size={iconSize} color={colors.accent} />
      </LinearGradient>
    );
  }
  return <Image source={{ uri: sizedImageUrl(uri, width), headers: IMAGE_HEADERS }} style={style as never} contentFit="cover" cachePolicy="memory-disk" transition={200} />;
}

/** Half-width grid card: picture, name, optional place line and description, call to action. */
export function BrowseTile({
  imageUrl,
  icon,
  title,
  subtitle,
  description,
  cta,
  onPress,
}: {
  imageUrl?: string;
  icon: IconName;
  title: string;
  subtitle?: string;
  description?: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <BrowseImage uri={imageUrl} icon={icon} style={styles.tileImage} width={200} />
      <View style={styles.tileBody}>
        <T variant="h3" numberOfLines={2}>
          {title}
        </T>
        {subtitle ? (
          <View style={styles.inline}>
            <Ionicons name="location-outline" size={13} color={colors.muted} />
            <T variant="caption" numberOfLines={1} style={{ flex: 1 }}>
              {subtitle}
            </T>
          </View>
        ) : null}
        {description ? (
          <T variant="body" numberOfLines={2} style={{ fontSize: 12.5, lineHeight: 18 }}>
            {description}
          </T>
        ) : null}
        <View style={{ flex: 1 }} />
        <View style={[styles.inline, { marginTop: 4 }]}>
          <Text style={styles.cta}>{cta}</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.accent} />
        </View>
      </View>
    </Pressable>
  );
}

/** Two-column placeholder while a grid loads. */
export function BrowseGridSkeleton() {
  return (
    <View style={[browseStyles.gridRow, styles.gridSkeleton]}>
      {Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={{ width: '48%', gap: 8 }}>
          <Skeleton height={112} radius={radius.lg} />
          <Skeleton width="80%" height={14} />
          <Skeleton width="50%" height={11} />
        </View>
      ))}
    </View>
  );
}

export const browseStyles = StyleSheet.create({
  gridRow: { justifyContent: 'space-between', paddingHorizontal: space.lg },
  header: { padding: space.lg, gap: space.md },
  count: { paddingHorizontal: 2 },
});

const styles = StyleSheet.create({
  intro: { flexDirection: 'row', gap: space.md, borderRadius: radius.lg, padding: space.lg },
  introIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pill: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.accent },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.foreground, paddingVertical: 12 },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  gridSkeleton: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  tile: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.card,
  },
  tileImage: { width: '100%', height: 112 },
  tileBody: { flex: 1, padding: space.md, gap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cta: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.accent },
});
