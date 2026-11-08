import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Button, Card, ErrorBox, Input, Screen, Skeleton, StickyFooter, T } from '@/components/ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space } from '@/theme';

const EMPTY = { name: '', email: '', gotra: '', addressLine: '', city: '', state: '', pincode: '' };

export default function ProfileEditScreen() {
  const { user, login } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    api
      .myProfile()
      .then((p) =>
        setForm({
          name: p.name ?? '',
          email: p.email ?? '',
          gotra: p.gotra ?? '',
          addressLine: p.addressLine ?? '',
          city: p.city ?? '',
          state: p.state ?? '',
          pincode: p.pincode ?? '',
        }),
      )
      .catch(() => setForm((f) => ({ ...f, name: user.name ?? '', email: user.email ?? '' })))
      .finally(() => setLoaded(true));
  }, [user]);

  if (!user) return <SignInPrompt message={t('account.profile.signIn')} next="/profile-edit" />;

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const pincodeError = form.pincode && !/^\d{6}$/.test(form.pincode) ? t('common.errors.pincode') : undefined;
  const emailError = form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim()) ? t('common.errors.email') : undefined;

  async function save() {
    setSaving(true);
    setError('');
    try {
      const res = await api.updateCustomerProfile({
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        gotra: form.gotra.trim(),
        addressLine: form.addressLine.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
      });
      await login(res);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } catch (e) {
      setError(errorMessage(e, t('account.profile.saveError')));
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 120 }}>
        <T variant="body">{t('account.profile.lead')}</T>
        <ErrorBox message={error} />

        {!loaded ? (
          <View style={{ gap: space.lg }}>
            <Skeleton height={200} radius={radius.lg} />
            <Skeleton height={260} radius={radius.lg} />
          </View>
        ) : (
          <>
            <Card style={{ gap: space.lg }}>
              <T variant="h2">{t('account.profile.personal')}</T>
              <Input label={t('account.profile.fullName')} icon="person-outline" value={form.name} onChangeText={set('name')} autoCapitalize="words" />
              <Input
                label={t('account.profile.email')}
                icon="mail-outline"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                onChangeText={set('email')}
                error={emailError}
              />
              <Input
                label={t('account.profile.gotra')}
                icon="leaf-outline"
                value={form.gotra}
                onChangeText={set('gotra')}
                hint={t('account.profile.gotraHint')}
              />
            </Card>

            <Card style={{ gap: space.lg }}>
              <T variant="h2">{t('account.profile.address')}</T>
              <Input label={t('account.profile.addressLine')} icon="home-outline" value={form.addressLine} onChangeText={set('addressLine')} />
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <Input label={t('account.profile.city')} value={form.city} onChangeText={set('city')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label={t('account.profile.state')} value={form.state} onChangeText={set('state')} />
                </View>
              </View>
              <Input
                label={t('account.profile.pincode')}
                icon="location-outline"
                keyboardType="number-pad"
                maxLength={6}
                value={form.pincode}
                onChangeText={(v) => set('pincode')(v.replace(/\D/g, ''))}
                error={pincodeError}
              />
            </Card>
          </>
        )}
      </Screen>
      <StickyFooter>
        <Button
          title={t('account.profile.save')}
          icon="checkmark"
          loading={saving}
          disabled={!loaded || !form.name.trim() || Boolean(pincodeError || emailError)}
          onPress={save}
          style={{ flex: 1 }}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}
