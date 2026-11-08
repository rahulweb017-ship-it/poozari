import Ionicons from '@expo/vector-icons/Ionicons';
import type { BookingStatus } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, gradients, radius, shadow, space, type } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

/* ───────────────────────── Typography ───────────────────────── */

type Variant = keyof typeof type;

export function T({
  variant = 'body',
  color,
  center,
  style,
  ...rest
}: TextProps & { variant?: Variant; color?: string; center?: boolean }) {
  return (
    <Text
      style={[type[variant], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}
      {...rest}
    />
  );
}

/* ───────────────────────── Layout ───────────────────────── */

export function Screen({
  children,
  style,
  padded = true,
  ...rest
}: ScrollViewProps & { children: React.ReactNode; padded?: boolean }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        padded && { padding: space.lg, paddingBottom: 48, gap: space.lg },
        style as ViewStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const base = [styles.card, padded && { padding: space.lg }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [base, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {children}
    </Pressable>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
  onAction,
}: {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <T variant="h2">{title}</T>
        {subtitle ? <T variant="caption">{subtitle}</T> : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <T variant="bodyStrong" color={colors.accent}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

/** Saffron gradient band used at the top of the main tabs. */
export function GradientHeader({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <LinearGradient
      colors={gradients.brand}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.gradientHeader, style]}
    >
      <SafeAreaView edges={['top']}>{children}</SafeAreaView>
    </LinearGradient>
  );
}

/** Bottom action bar that sits above the home indicator. */
export function StickyFooter({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView edges={['bottom']} style={styles.footer}>
      <View style={styles.footerInner}>{children}</View>
    </SafeAreaView>
  );
}

/* ───────────────────────── Buttons ───────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'light';

export function Button({
  title,
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  loading,
  disabled,
  style,
  onPress,
  ...rest
}: PressableProps & {
  title: string;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  const fg =
    variant === 'primary' || variant === 'danger'
      ? '#fff'
      : variant === 'light'
        ? colors.accent
        : variant === 'ghost'
          ? colors.inkSoft
          : colors.accent;
  const height = size === 'lg' ? 52 : 42;

  const content = loading ? (
    <ActivityIndicator color={fg} />
  ) : (
    <View style={styles.buttonRow}>
      {icon ? <Ionicons name={icon} size={size === 'lg' ? 19 : 16} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg, fontSize: size === 'lg' ? 15 : 13 }]}>{title}</Text>
      {iconRight ? <Ionicons name={iconRight} size={size === 'lg' ? 19 : 16} color={fg} /> : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={(e) => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.(e);
      }}
      style={({ pressed }) => [
        { borderRadius: radius.pill, opacity: isDisabled ? 0.45 : 1 },
        pressed && !isDisabled && { transform: [{ scale: 0.98 }] },
        variant === 'primary' && shadow.card,
        style,
      ]}
      {...rest}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.button, { height }]}
        >
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.button,
            { height },
            variant === 'secondary' && { backgroundColor: colors.accentSoft },
            variant === 'outline' && { borderWidth: 1.5, borderColor: colors.accent },
            variant === 'danger' && { backgroundColor: colors.danger },
            variant === 'light' && { backgroundColor: '#fff' },
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color = colors.foreground,
  background = colors.card,
  size = 40,
  badge,
  accessibilityLabel,
}: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  background?: string;
  size?: number;
  badge?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={size * 0.5} color={color} />
      {badge ? <View style={styles.iconBadge} /> : null}
    </Pressable>
  );
}

/* ───────────────────────── Inputs ───────────────────────── */

export function Input({
  label,
  icon,
  error,
  hint,
  style,
  ...props
}: TextInputProps & { label?: string; icon?: IconName; error?: string; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T variant="label">{label}</T> : null}
      <View
        style={[
          styles.inputWrap,
          props.multiline && { alignItems: 'flex-start', paddingTop: 12 },
          focused && { borderColor: colors.accent, backgroundColor: '#fff' },
          error ? { borderColor: colors.danger } : null,
        ]}
      >
        {icon ? (
          <Ionicons name={icon} size={18} color={focused ? colors.accent : colors.muted} style={{ marginRight: 10 }} />
        ) : null}
        <TextInput
          placeholderTextColor={colors.placeholder}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            styles.input,
            props.multiline && { minHeight: 84, textAlignVertical: 'top', paddingTop: 0 },
            style,
          ]}
        />
      </View>
      {error ? (
        <T variant="caption" color={colors.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="caption">{hint}</T>
      ) : null}
    </View>
  );
}

/** Looks like an input, opens a picker. */
export function SelectField({
  label,
  icon,
  value,
  placeholder,
  onPress,
}: {
  label?: string;
  icon?: IconName;
  value?: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <T variant="label">{label}</T> : null}
      <Pressable style={styles.inputWrap} onPress={onPress}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} style={{ marginRight: 10 }} /> : null}
        <Text style={[styles.input, { paddingVertical: 15 }, !value && { color: colors.placeholder }]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** Six separate boxes over one hidden input, so paste and autofill still work. */
export function OtpInput({
  value,
  onChange,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
}) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.otpRow}>
      {Array.from({ length }).map((_, i) => {
        const char = value[i] ?? '';
        const active = focused && (i === value.length || (i === length - 1 && value.length === length));
        return (
          <View
            key={i}
            style={[
              styles.otpBox,
              char ? { borderColor: colors.accent, backgroundColor: colors.accentSoft } : null,
              active && { borderColor: colors.accent, borderWidth: 2 },
            ]}
          >
            <Text style={styles.otpChar}>{char}</Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={length}
        autoFocus
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.otpHidden}
        caretHidden
      />
    </Pressable>
  );
}

/* ───────────────────────── Feedback ───────────────────────── */

type Tone = 'success' | 'danger' | 'warning' | 'info' | 'accent' | 'muted' | 'live';

const TONES: Record<Tone, [string, string]> = {
  success: [colors.success, colors.successSoft],
  danger: [colors.danger, colors.dangerSoft],
  warning: [colors.warning, colors.warningSoft],
  info: [colors.info, colors.infoSoft],
  accent: [colors.accent, colors.accentSoft],
  muted: [colors.muted, '#F2ECE5'],
  live: ['#fff', colors.live],
};

const NOTICE_ICON: Record<'success' | 'danger' | 'warning' | 'info', IconName> = {
  success: 'checkmark-circle',
  danger: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
};

export function Notice({
  message,
  tone = 'info',
}: {
  message?: string | null;
  tone?: 'success' | 'danger' | 'warning' | 'info';
}) {
  if (!message) return null;
  const [fg, bg] = TONES[tone];
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={NOTICE_ICON[tone]} size={18} color={fg} />
      <T variant="body" color={fg} style={{ flex: 1, fontFamily: fonts.medium, fontSize: 13 }}>
        {message}
      </T>
    </View>
  );
}

export const ErrorBox = ({ message }: { message?: string | null }) => <Notice message={message} tone="danger" />;
export const InfoBox = ({ message }: { message?: string | null }) => <Notice message={message} tone="success" />;

export function Badge({ label, tone = 'muted', icon, dot }: { label: string; tone?: Tone; icon?: IconName; dot?: boolean }) {
  const [fg, bg] = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: fg }]} /> : null}
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  PENDING_PAYMENT: 'warning',
  PAID: 'info',
  ASSIGNED: 'info',
  ACCEPTED: 'info',
  SCHEDULED: 'accent',
  IN_PROGRESS: 'accent',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  REFUNDED: 'danger',
};

export function StatusPill({ status }: { status: BookingStatus }) {
  const { t } = useI18n();
  return <Badge label={t(`common.bookingStatus.${status}`)} tone={STATUS_TONE[status] ?? 'muted'} dot />;
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.accent} />
      {label ? <T variant="caption" style={{ marginTop: 12 }}>{label}</T> : null}
    </View>
  );
}

export function Skeleton({ width, height, radius: r = radius.sm, style }: { width?: number | `${number}%`; height: number; radius?: number; style?: ViewStyle }) {
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={[{ width: width ?? '100%', height, borderRadius: r, backgroundColor: '#EFE7DD', opacity }, style]}
    />
  );
}

/** Placeholder for a list of cards while data loads. */
export function SkeletonList({ count = 3, image = true }: { count?: number; image?: boolean }) {
  return (
    <View style={{ gap: space.lg, padding: space.lg }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
          {image ? <Skeleton height={150} radius={0} /> : null}
          <View style={{ padding: space.lg, gap: 10 }}>
            <Skeleton width="40%" height={12} />
            <Skeleton width="80%" height={18} />
            <Skeleton width="60%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  icon = 'flame-outline',
  title,
  text,
  action,
  onAction,
  compact,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: compact ? 12 : 48, paddingHorizontal: compact ? 8 : 24, gap: compact ? 6 : 10 }}>
      <View style={[styles.emptyIcon, compact && { width: 52, height: 52, borderRadius: 26 }]}>
        <Ionicons name={icon} size={compact ? 24 : 34} color={colors.accent} />
      </View>
      <T variant={compact ? 'h3' : 'h2'} center>
        {title}
      </T>
      {text ? (
        <T variant="body" center>
          {text}
        </T>
      ) : null}
      {action && onAction ? (
        <Button title={action} size="md" variant="secondary" onPress={onAction} style={{ marginTop: 6, minWidth: 180 }} />
      ) : null}
    </View>
  );
}

/* ───────────────────────── Lists & data ───────────────────────── */

/** Settings-style row: icon tile, label, optional value and chevron. */
export function ListRow({
  icon,
  label,
  value,
  onPress,
  tone = colors.accent,
  last,
  danger,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  tone?: string;
  last?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={[styles.listRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.line }]}
    >
      <View style={[styles.listIcon, { backgroundColor: danger ? colors.dangerSoft : colors.accentSoft }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.danger : tone} />
      </View>
      <T variant="bodyStrong" style={{ flex: 1 }} color={danger ? colors.danger : undefined}>
        {label}
      </T>
      {value ? <T variant="caption">{value}</T> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.placeholder} /> : null}
    </Pressable>
  );
}

/** Icon + label + value detail line. Renders nothing for an empty value. */
export function InfoRow({ icon, label, value }: { icon: IconName; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={colors.accent} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <T variant="caption">{label}</T>
        <T variant="bodyStrong">{value}</T>
      </View>
    </View>
  );
}

/** Label on the left, value on the right; used in price breakdowns. */
export function Row({ label, value, strong }: { label: string; value?: string | number | null; strong?: boolean }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <View style={styles.row}>
      <T variant={strong ? 'bodyStrong' : 'body'} style={{ flex: 1 }}>
        {label}
      </T>
      <T variant={strong ? 'price' : 'bodyStrong'}>{String(value)}</T>
    </View>
  );
}

export function Segmented<V extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.segment, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!active) Haptics.selectionAsync().catch(() => undefined);
              onChange(o.value);
            }}
            style={[styles.segmentItem, active && [styles.segmentActive, shadow.card]]}
          >
            <Text style={[styles.segmentText, active && { color: colors.accent }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon?: IconName;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.foreground, borderColor: colors.foreground }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={active ? '#fff' : colors.accent} /> : null}
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, size = 56 }: { name?: string | null; size?: number }) {
  const initials =
    (name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: 'rgba(255,255,255,0.25)',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.6)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {initials ? (
        <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.36, color: '#fff' }}>{initials}</Text>
      ) : (
        <Ionicons name="person" size={size * 0.45} color="#fff" />
      )}
    </View>
  );
}

/** Small metric tile for dashboards. */
export function StatTile({
  icon,
  label,
  value,
  tone = colors.accent,
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={[styles.card, styles.stat]}>
      <View style={[styles.listIcon, { backgroundColor: `${tone}1A` }]}>
        <Ionicons name={icon} size={18} color={tone} />
      </View>
      <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: colors.foreground }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <T variant="caption">{label}</T>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    gap: space.sm,
    ...shadow.card,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  gradientHeader: { paddingHorizontal: space.lg, paddingBottom: space.xl, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    ...shadow.raised,
  },
  footerInner: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  button: { borderRadius: radius.pill, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { fontFamily: fonts.bold, letterSpacing: 0.2 },
  iconBadge: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.live,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FCFAF7',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.foreground, paddingVertical: 13 },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  otpBox: {
    flex: 1,
    aspectRatio: 0.9,
    maxHeight: 58,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: '#FCFAF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpChar: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.foreground },
  otpHidden: { position: 'absolute', width: '100%', height: '100%', opacity: 0.01, color: 'transparent' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: space.lg },
  listIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoRow: { flexDirection: 'row', gap: 12, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  segment: { flexDirection: 'row', backgroundColor: '#F1EAE2', borderRadius: radius.pill, padding: 4 },
  segmentItem: { flex: 1, borderRadius: radius.pill, paddingVertical: 10, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.card },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.muted },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.foreground },
  stat: { flexBasis: '47%', flexGrow: 1, padding: space.lg, gap: 6 },
});
