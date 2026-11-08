import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './ui';
import type { Lang } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'हिं' },
];

/** Compact EN | हिं switch for screens shown before sign-in. */
export function LanguagePill() {
  const { lang, setLang, t } = useI18n();
  return (
    <View style={styles.pill} accessibilityRole="radiogroup" accessibilityLabel={t('auth.language.switchTo')}>
      {LANG_OPTIONS.map((o) => {
        const active = o.value === lang;
        return (
          <Pressable
            key={o.value}
            onPress={() => setLang(o.value)}
            hitSlop={6}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={[styles.pillOption, active && styles.pillOptionActive]}
          >
            <Text style={[styles.pillText, active && styles.pillTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Branded gradient top with a white sheet for sign-in forms. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={styles.nav}>
            {router.canGoBack() ? (
              <IconButton icon="close" color="#fff" background="rgba(255,255,255,0.18)" onPress={() => router.back()} />
            ) : (
              <View />
            )}
            <LanguagePill />
          </View>
          <View style={styles.logoWrap}>
            <Image source={require('../../assets/icon.png')} style={styles.logo} contentFit="contain" />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </LinearGradient>

        <View style={styles.sheet}>{children}</View>
        {footer ? <View style={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 24, gap: 12 }}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: space.xl, paddingBottom: 64 },
  nav: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  pill: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  pillOption: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  pillOptionActive: { backgroundColor: '#fff' },
  pillText: { fontFamily: fonts.bold, fontSize: 13, color: '#fff' },
  pillTextActive: { color: colors.accent },
  logoWrap: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logo: { width: 72, height: 72 },
  title: { fontFamily: fonts.display, fontSize: 32, color: '#fff', marginTop: 14, textAlign: 'center' },
  subtitle: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.88)', textAlign: 'center', marginTop: 4 },
  sheet: {
    marginTop: -40,
    marginHorizontal: space.lg,
    marginBottom: space.lg,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.lg,
    ...shadow.raised,
  },
});
