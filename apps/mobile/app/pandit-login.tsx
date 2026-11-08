import Ionicons from '@expo/vector-icons/Ionicons';
import { UserRole } from '@poozari/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthShell } from '@/components/auth-shell';
import { Button, ErrorBox, Input, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, fonts } from '@/theme';

export default function PanditLoginScreen() {
  const { login } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    setLoading(true);
    try {
      const res = await api.staffLogin({ email: email.trim(), password });
      if (res.user.role !== UserRole.PANDIT) {
        setError(t('auth.errors.panditOnly'));
        return;
      }
      await login(res);
      router.replace('/pandit');
    } catch (e) {
      setError(errorMessage(e, t('auth.errors.loginFailed')));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t('auth.pandit.title')}
      subtitle={t('auth.pandit.subtitle')}
      footer={
        <T variant="caption" center>
          {t('auth.pandit.footer')}
        </T>
      }
    >
      <View style={{ gap: 4 }}>
        <T variant="h2">{t('auth.pandit.heading')}</T>
        <T variant="caption">{t('auth.pandit.lead')}</T>
      </View>
      <ErrorBox message={error} />
      <Input
        label={t('auth.pandit.emailLabel')}
        icon="mail-outline"
        placeholder="pandit@poozari.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
      />
      <View>
        <Input
          label={t('auth.pandit.passwordLabel')}
          icon="lock-closed-outline"
          placeholder={t('auth.pandit.passwordPlaceholder')}
          secureTextEntry={!showPassword}
          value={password}
          onChangeText={setPassword}
          style={{ paddingRight: 36 }}
        />
        <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={10} style={{ position: 'absolute', right: 14, bottom: 15 }}>
          <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Button title={t('auth.pandit.heading')} iconRight="arrow-forward" loading={loading} disabled={!email || !password} onPress={submit} />
      <Pressable onPress={() => router.replace('/login')} style={{ alignSelf: 'center' }} hitSlop={8}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.accent }}>{t('auth.pandit.devotee')}</Text>
      </Pressable>
    </AuthShell>
  );
}
