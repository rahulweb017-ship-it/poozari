import { UserRole } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Card, ErrorBox, Input, Screen, StickyFooter, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

/** The API's passwordSchema minimum. */
const MIN = 8;

export default function PanditPasswordScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (user?.role !== UserRole.PANDIT) return <Redirect href="/pandit-login" />;

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const newError = form.newPassword && form.newPassword.length < MIN ? t('pandit.password.tooShort') : undefined;
  const confirmError =
    form.confirmPassword && form.confirmPassword !== form.newPassword ? t('pandit.password.mismatch') : undefined;
  const ready =
    form.currentPassword.length >= MIN &&
    form.newPassword.length >= MIN &&
    form.confirmPassword === form.newPassword;

  async function save() {
    setSaving(true);
    setError('');
    try {
      await api.changePassword(form);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(t('pandit.password.saved'));
      router.back();
    } catch (e) {
      setError(errorMessage(e, t('pandit.password.failed')));
    } finally {
      setSaving(false);
    }
  }

  const common = {
    secureTextEntry: true,
    autoCapitalize: 'none' as const,
    autoCorrect: false,
    icon: 'lock-closed-outline' as const,
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 120 }}>
        <T variant="body">{t('pandit.password.lead')}</T>
        <ErrorBox message={error} />
        <Card style={{ gap: space.lg }}>
          <Input
            {...common}
            label={t('pandit.password.current')}
            autoComplete="current-password"
            textContentType="password"
            value={form.currentPassword}
            onChangeText={set('currentPassword')}
          />
          <Input
            {...common}
            label={t('pandit.password.new')}
            autoComplete="new-password"
            textContentType="newPassword"
            value={form.newPassword}
            onChangeText={set('newPassword')}
            error={newError}
          />
          <Input
            {...common}
            label={t('pandit.password.confirm')}
            autoComplete="new-password"
            textContentType="newPassword"
            value={form.confirmPassword}
            onChangeText={set('confirmPassword')}
            error={confirmError}
          />
        </Card>
      </Screen>
      <StickyFooter>
        <Button
          title={t('pandit.password.save')}
          icon="checkmark"
          loading={saving}
          disabled={!ready}
          onPress={save}
          style={{ flex: 1 }}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}
