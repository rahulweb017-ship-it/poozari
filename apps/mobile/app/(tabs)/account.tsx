import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import {
  Avatar,
  Button,
  Card,
  Chip,
  GradientHeader,
  IconButton,
  Ionicons,
  ListRow,
  Screen,
  Segmented,
  T,
  type IconName,
} from '@/components/ui';
import { api, errorMessage, SITE_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Lang, MessageKey } from '@/i18n';
import { useCurrency } from '@/lib/currency';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius, shadow, space } from '@/theme';

/** `web` rows open the website; the rest are in-app routes. */
type Link = { icon: IconName; label: MessageKey } & ({ web: string } | { href: Href });

const EXPLORE: Link[] = [
  { icon: 'basket-outline', label: 'account.rows.shop', href: '/(tabs)/shop' },
  { icon: 'book-outline', label: 'account.rows.blog', href: '/blog' },
];

const HELP: Link[] = [
  { icon: 'sparkles-outline', label: 'account.rows.howItWorks', web: '/how-it-works' },
  { icon: 'help-circle-outline', label: 'account.rows.faq', web: '/faq' },
  { icon: 'create-outline', label: 'account.rows.enquiry', href: '/enquiry' },
  { icon: 'chatbubbles-outline', label: 'account.rows.contact', href: '/contact' },
];

const LEGAL: Link[] = [
  { icon: 'document-text-outline', label: 'account.rows.terms', web: '/terms-and-conditions' },
  { icon: 'shield-outline', label: 'account.rows.privacy', web: '/privacy-policy' },
  { icon: 'refresh-circle-outline', label: 'account.rows.refund', web: '/cancellation-and-refund' },
];

const open = (path: string) => Linking.openURL(`${SITE_URL}${path}`).catch(() => undefined);
const follow = (l: Link) => ('web' in l ? open(l.web) : router.push(l.href));

export default function AccountScreen() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { currency, options: currencies, setCurrencyCode } = useCurrency();
  const contact = user ? [user.phone, user.email].filter(Boolean).join('  ·  ') : '';

  function confirmSignOut() {
    Alert.alert(t('account.signOut.title'), t('account.signOut.text'), [
      { text: t('common.actions.cancel'), style: 'cancel' },
      {
        text: t('account.rows.signOut'),
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(tabs)');
        },
      },
    ]);
  }

  function confirmDelete() {
    Alert.alert(t('account.deleteAccount.title'), t('account.deleteAccount.text'), [
      { text: t('common.actions.cancel'), style: 'cancel' },
      {
        text: t('account.deleteAccount.confirm'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteAccount();
            await logout();
            router.replace('/(tabs)');
          } catch (e) {
            const blocked = (e as { status?: number }).status === 409;
            Alert.alert(
              t('account.deleteAccount.title'),
              blocked ? t('account.deleteAccount.blocked') : errorMessage(e, t('account.deleteAccount.failed')),
            );
          }
        },
      },
    ]);
  }

  return (
    <Screen padded={false}>
      <GradientHeader style={{ paddingBottom: 56 }}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>{t('account.header.title')}</Text>
          {user ? (
            <IconButton
              icon="create-outline"
              color="#fff"
              background="rgba(255,255,255,0.18)"
              onPress={() => router.push('/profile-edit')}
            />
          ) : null}
        </View>
        <View style={styles.profile}>
          <Avatar name={user?.name} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {user ? user.name || t('account.header.devotee') : t('account.header.welcome')}
            </Text>
            <Text style={styles.contact} numberOfLines={1}>
              {user ? contact : t('account.header.signInHint')}
            </Text>
          </View>
        </View>
      </GradientHeader>

      <View style={styles.body}>
        {user ? (
          <View style={styles.quick}>
            <QuickAction icon="calendar" label={t('account.quick.bookings')} onPress={() => router.push('/(tabs)/bookings')} />
            <QuickAction icon="radio" label={t('account.quick.live')} onPress={() => router.push('/(tabs)/live')} />
            <QuickAction icon="basket" label={t('account.quick.shop')} onPress={() => router.push('/(tabs)/shop')} />
            <QuickAction icon="flame" label={t('account.quick.book')} onPress={() => router.push('/(tabs)')} />
          </View>
        ) : (
          <Card style={[styles.lift, { gap: space.md }]}>
            <T variant="h3">{t('account.signIn.title')}</T>
            <T variant="caption">{t('account.signIn.text')}</T>
            <Button title={t('common.actions.signIn')} icon="log-in-outline" onPress={() => router.push('/login')} />
          </Card>
        )}

        {user ? (
          <Section title={t('account.sections.account')}>
            <ListRow
              icon="person-outline"
              label={t('account.rows.editProfile')}
              value={t('account.rows.sankalp')}
              onPress={() => router.push('/profile-edit')}
            />
            <ListRow icon="receipt-outline" label={t('account.rows.myBookings')} onPress={() => router.push('/(tabs)/bookings')} />
            <ListRow icon="bag-handle-outline" label={t('account.rows.myOrders')} onPress={() => router.push('/orders')} last />
          </Section>
        ) : null}

        <View style={{ gap: space.sm }}>
          <T variant="label" style={{ marginLeft: 4 }}>
            {t('common.language.label')}
          </T>
          <Segmented<Lang>
            options={[
              { value: 'en', label: t('common.language.en') },
              { value: 'hi', label: t('common.language.hi') },
            ]}
            value={lang}
            onChange={setLang}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <T variant="label" style={{ marginLeft: 4 }}>
            {t('common.currency.label')}
          </T>
          <View style={styles.currencies}>
            {currencies.map((c) => (
              <Chip
                key={c.code}
                label={`${c.symbol} ${c.code}`}
                active={c.code === currency.code}
                onPress={() => setCurrencyCode(c.code)}
              />
            ))}
          </View>
        </View>

        <LinkSection title={t('account.sections.explore')} links={EXPLORE} />
        <LinkSection title={t('account.sections.help')} links={HELP} />

        <Section title={t('account.sections.pandits')}>
          <ListRow icon="school-outline" label={t('account.rows.becomePujari')} onPress={() => router.push('/become-pujari')} />
          <ListRow icon="key-outline" label={t('account.rows.panditLogin')} onPress={() => router.push('/pandit-login')} last />
        </Section>

        <LinkSection title={t('account.sections.legal')} links={LEGAL} />

        {user ? (
          <Card padded={false}>
            <ListRow icon="log-out-outline" label={t('account.rows.signOut')} danger onPress={confirmSignOut} />
            <ListRow icon="trash-outline" label={t('account.rows.deleteAccount')} danger onPress={confirmDelete} last />
          </Card>
        ) : null}

        <View style={styles.footer}>
          <Ionicons name="flame" size={18} color={colors.accent} />
          <T variant="caption" center>
            Aapki Aasta, Humara Kartavya
          </T>
          <T variant="caption" center style={{ fontSize: 11 }}>
            poozari.com · v{Constants.expoConfig?.version ?? '1.0'}
          </T>
        </View>
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <T variant="label" style={{ marginLeft: 4 }}>
        {title}
      </T>
      <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
        {children}
      </Card>
    </View>
  );
}

function LinkSection({ title, links }: { title: string; links: Link[] }) {
  const { t } = useI18n();
  return (
    <Section title={title}>
      {links.map((l, i) => (
        <ListRow key={l.label} icon={l.icon} label={t(l.label)} onPress={() => follow(l)} last={i === links.length - 1} />
      ))}
    </Section>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.quickItem}>
      <View style={styles.quickIcon}>
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <T variant="caption" color={colors.foreground} center numberOfLines={2} maxFontSizeMultiplier={1.15} style={{ fontFamily: fonts.semibold }}>
        {label}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.sm, minHeight: 44 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 18, color: '#fff' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
  name: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: '#fff' },
  contact: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  body: { paddingHorizontal: space.lg, gap: space.xl, marginTop: -36, paddingBottom: 40 },
  lift: { ...shadow.raised },
  currencies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quick: { flexDirection: 'row', gap: space.sm },
  // Narrow sides: four across leaves little room, and a long label would break mid-word.
  quickItem: { flex: 1, alignItems: 'center', paddingVertical: space.lg, paddingHorizontal: space.xs, gap: 8, ...shadow.raised },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { alignItems: 'center', gap: 4, paddingTop: space.sm },
});
