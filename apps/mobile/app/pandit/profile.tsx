import type { PanditProfile } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, Text, View } from 'react-native';
import {
  Avatar,
  Badge,
  Card,
  ErrorBox,
  GradientHeader,
  Ionicons,
  ListRow,
  Screen,
  Segmented,
  Skeleton,
  StatTile,
  T,
} from '@/components/ui';
import { api, errorMessage, SITE_URL } from '@/lib/api';
import type { Lang } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius, shadow, space } from '@/theme';

export default function PanditProfileScreen() {
  const { logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [profile, setProfile] = useState<PanditProfile | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Reload on focus so changes made on the edit screen show on return.
  useFocusEffect(
    useCallback(() => {
      api
        .panditProfile()
        .then((p) => {
          setProfile(p);
          setError('');
        })
        .catch((e) => setError(errorMessage(e, t('pandit.profile.loadFailed'))));
    }, []),
  );

  async function toggle(isAvailable: boolean) {
    if (!profile) return;
    Haptics.selectionAsync().catch(() => undefined);
    setSaving(true);
    setError('');
    setProfile({ ...profile, isAvailable });
    try {
      setProfile(await api.panditSetAvailability(isAvailable));
    } catch (e) {
      setProfile({ ...profile, isAvailable: !isAvailable });
      setError(errorMessage(e, t('pandit.profile.availabilityFailed')));
    } finally {
      setSaving(false);
    }
  }

  function confirmSignOut() {
    Alert.alert(t('pandit.profile.signOutTitle'), t('pandit.profile.signOutText'), [
      { text: t('common.actions.cancel'), style: 'cancel' },
      {
        text: t('pandit.profile.signOut'),
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(tabs)');
        },
      },
    ]);
  }

  return (
    <Screen padded={false}>
      <GradientHeader style={{ paddingBottom: 56 }}>
        <Text style={styles.headerTitle}>{t('pandit.profile.title')}</Text>
        <View style={styles.profile}>
          <Avatar name={profile?.displayName} size={64} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.name} numberOfLines={1}>
              {profile?.displayName ?? ' '}
            </Text>
            {profile ? (
              <Text style={styles.contact} numberOfLines={1}>
                {[profile.phone, profile.email].filter(Boolean).join('  ·  ')}
              </Text>
            ) : null}
          </View>
        </View>
      </GradientHeader>

      <View style={styles.body}>
        <ErrorBox message={error} />

        {!profile ? (
          error ? null : (
            <>
              <Skeleton height={90} radius={radius.lg} />
              <Skeleton height={180} radius={radius.lg} />
            </>
          )
        ) : (
          <>
            <Card style={[styles.availability, shadow.raised]}>
              <View style={[styles.statusDot, { backgroundColor: profile.isAvailable ? colors.success : colors.placeholder }]} />
              <View style={{ flex: 1 }}>
                <T variant="h3">{profile.isAvailable ? t('pandit.profile.available') : t('pandit.profile.unavailable')}</T>
                <T variant="caption">
                  {profile.isAvailable
                    ? t('pandit.profile.availableText')
                    : t('pandit.profile.unavailableText')}
                </T>
              </View>
              <Switch
                value={profile.isAvailable}
                disabled={saving}
                onValueChange={toggle}
                trackColor={{ true: colors.accent, false: colors.border }}
                thumbColor="#fff"
              />
            </Card>

            <View style={styles.grid}>
              <StatTile icon="ribbon" label={t('pandit.profile.experience')} value={t('pandit.profile.years', { n: profile.experienceYears })} />
              <StatTile
                icon="star"
                label={t('pandit.profile.rating')}
                value={profile.rating ? profile.rating.toFixed(1) : t('pandit.profile.ratingNew')}
                tone={colors.gold}
              />
            </View>

            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T variant="h2">{t('pandit.profile.yourProfile')}</T>
                <Badge
                  label={profile.isActive ? t('pandit.profile.verified') : t('pandit.profile.inactive')}
                  tone={profile.isActive ? 'success' : 'danger'}
                  icon={profile.isActive ? 'shield-checkmark' : 'alert-circle'}
                />
              </View>
              {profile.bio ? <T variant="body">{profile.bio}</T> : null}
              {profile.specializations.length ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <T variant="label">{t('pandit.profile.specializations')}</T>
                  <View style={styles.tags}>
                    {profile.specializations.map((s) => (
                      <View key={s} style={styles.tag}>
                        <Text style={styles.tagText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              {profile.servicePincodes.length ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <T variant="label">{t('pandit.profile.pincodes')}</T>
                  <View style={styles.tags}>
                    {profile.servicePincodes.map((p) => (
                      <View key={p} style={[styles.tag, { backgroundColor: colors.line }]}>
                        <Ionicons name="location-outline" size={12} color={colors.inkSoft} />
                        <Text style={[styles.tagText, { color: colors.inkSoft }]}>{p}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </Card>

            <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
              <ListRow icon="create-outline" label={t('pandit.profile.editProfile')} onPress={() => router.push('/pandit-edit')} />
              <ListRow
                icon="key-outline"
                label={t('pandit.profile.changePassword')}
                onPress={() => router.push('/pandit-password')}
                last
              />
            </Card>
          </>
        )}

        <Card>
          <View style={styles.langHead}>
            <Ionicons name="language-outline" size={18} color={colors.accent} />
            <T variant="h3">{t('common.language.label')}</T>
          </View>
          <Segmented<Lang>
            options={[
              { value: 'en', label: t('common.language.en') },
              { value: 'hi', label: t('common.language.hi') },
            ]}
            value={lang}
            onChange={setLang}
          />
        </Card>

        <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
          <ListRow
            icon="chatbubbles-outline"
            label={t('pandit.profile.contact')}
            onPress={() => Linking.openURL(`${SITE_URL}/contact`).catch(() => undefined)}
          />
          <ListRow icon="log-out-outline" label={t('pandit.profile.signOut')} danger onPress={confirmSignOut} last />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerTitle: { fontFamily: fonts.bold, fontSize: 18, color: '#fff', paddingTop: space.md },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
  name: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: '#fff' },
  contact: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.88)' },
  body: { paddingHorizontal: space.lg, gap: space.lg, marginTop: -36, paddingBottom: 40 },
  availability: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  grid: { flexDirection: 'row', gap: space.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accent },
  langHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
