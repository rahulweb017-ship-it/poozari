import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { Button, Card, T, type IconName } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { colors, gradients, radius, space } from '@/theme';

/** Same rule as the API's phoneSchema; spaces, dashes and brackets are stripped first. */
const PHONE_RE = /^(\+?91)?[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanPhone(value: string) {
  return value.trim().replace(/[\s()-]/g, '');
}

export function isPhone(value: string) {
  return PHONE_RE.test(cleanPhone(value));
}

export function isEmail(value: string) {
  return EMAIL_RE.test(value.trim());
}

/** "Hindi, Sanskrit , " -> ['Hindi', 'Sanskrit'] */
export function splitCommaList(value: string) {
  return value
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function hasErrors(errors: Record<string, string | undefined>) {
  return Object.values(errors).some(Boolean);
}

/** Soft saffron intro band at the top of a form screen. */
export function FormIntro({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <LinearGradient colors={gradients.brandSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.intro}>
      <View style={styles.introIcon}>
        <Ionicons name={icon} size={22} color={colors.accent} />
      </View>
      <T variant="h1">{title}</T>
      <T variant="body">{body}</T>
    </LinearGradient>
  );
}

/** Card with an icon tile and heading, grouping related fields. */
export function FormSection({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="h3">{title}</T>
          {subtitle ? <T variant="caption">{subtitle}</T> : null}
        </View>
      </View>
      {children}
    </Card>
  );
}

/** Replaces a form once it has been sent. */
export function FormSuccess({
  heading,
  body,
  againLabel,
  onAgain,
}: {
  heading: string;
  body: string;
  againLabel: string;
  onAgain: () => void;
}) {
  const { t } = useI18n();
  return (
    <Card style={styles.success}>
      <View style={styles.successRing}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={38} color="#fff" />
        </View>
      </View>
      <T variant="h1" center>
        {heading}
      </T>
      <T variant="body" center style={{ marginBottom: space.sm }}>
        {body}
      </T>
      <Button title={againLabel} variant="secondary" icon="refresh" onPress={onAgain} style={{ alignSelf: 'stretch' }} />
      <Button
        title={t('forms.shared.backHome')}
        variant="ghost"
        icon="home-outline"
        onPress={() => router.replace('/(tabs)')}
        style={{ alignSelf: 'stretch' }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { borderRadius: radius.lg, padding: space.xl, gap: space.sm },
  introIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  success: { alignItems: 'center', padding: space.xxl, gap: space.md, marginTop: space.lg },
  successRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
