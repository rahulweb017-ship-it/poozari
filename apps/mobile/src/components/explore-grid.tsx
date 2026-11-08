import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SectionHeader, type IconName } from './ui';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius, shadow, space } from '@/theme';

const ITEMS: { icon: IconName; label: MessageKey; href: Href }[] = [
  { icon: 'business', label: 'common.explore.temples', href: '/temples' },
  { icon: 'water', label: 'common.explore.teerth', href: '/teerth' },
  { icon: 'videocam', label: 'common.explore.digital', href: '/digital' },
  { icon: 'sunny', label: 'common.explore.deities', href: '/catalogue/deity' },
  { icon: 'sparkles', label: 'common.explore.festivals', href: '/catalogue/festival' },
  { icon: 'heart', label: 'common.explore.benefits', href: '/catalogue/benefit' },
  { icon: 'book', label: 'common.explore.blog', href: '/blog' },
  { icon: 'chatbubbles', label: 'common.explore.enquiry', href: '/enquiry' },
];

/** Shortcut tiles on the home screen into the browse sections. */
export function ExploreGrid() {
  const { t } = useI18n();
  return (
    <View style={{ gap: space.md }}>
      <SectionHeader title={t('common.explore.title')} subtitle={t('common.explore.subtitle')} />
      <View style={styles.grid}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => router.push(item.href)}
            style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.96 }] }]}
          >
            <View style={styles.icon}>
              <Ionicons name={item.icon} size={22} color={colors.accent} />
            </View>
            <Text style={styles.label} numberOfLines={2}>
              {t(item.label)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: 4,
    ...shadow.card,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15, color: colors.foreground, textAlign: 'center' },
});
