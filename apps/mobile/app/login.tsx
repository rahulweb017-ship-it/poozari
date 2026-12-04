import Ionicons from '@expo/vector-icons/Ionicons';
import { OTP_LENGTH, UserRole, type AuthResponse } from '@poozari/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthShell } from '@/components/auth-shell';
import { Button, ErrorBox, Input, Notice, OtpInput, Segmented, T } from '@/components/ui';
import { api, errorMessage, SITE_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius } from '@/theme';

type Channel = 'phone' | 'email';

// Must match the API's PHONE_LOGIN_ENABLED, which refuses SMS codes unless it is on.
const PHONE_LOGIN_ENABLED = process.env.EXPO_PUBLIC_PHONE_LOGIN_ENABLED === 'true';

export default function LoginScreen() {
  const { login } = useAuth();
  const { t } = useI18n();
  const { next } = useLocalSearchParams<{ next?: string }>();

  const [usePassword, setUsePassword] = useState(false);
  const [channel, setChannel] = useState<Channel>(PHONE_LOGIN_ENABLED ? 'phone' : 'email');
  const [step, setStep] = useState<'identify' | 'code'>('identify');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const target = channel === 'phone' ? { phone: phone.trim() } : { email: email.trim() };
  const identifier = channel === 'phone' ? phone.trim() : email.trim();

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function reset() {
    setStep('identify');
    setCode('');
    setDevCode(null);
    setResendIn(0);
    setError('');
  }

  async function finish(res: AuthResponse) {
    await login(res);
    if (res.user.role === UserRole.PANDIT) router.replace('/pandit');
    else if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  async function requestOtp() {
    setError('');
    setLoading(true);
    try {
      const res = await api.requestOtp(target);
      setDevCode(res.devCode ?? null);
      setResendIn(res.resendAfterSeconds ?? 60);
      setCode('');
      setStep('code');
    } catch (e) {
      setError(errorMessage(e, t('auth.errors.sendFailed')));
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp() {
    setError('');
    setLoading(true);
    try {
      await finish(await api.verifyOtp({ ...target, code: code.trim(), name: name.trim() || undefined }));
    } catch (e) {
      setError(errorMessage(e, t('auth.errors.invalidCode')));
    } finally {
      setLoading(false);
    }
  }

  async function passwordLogin() {
    setError('');
    setLoading(true);
    try {
      await finish(await api.customerPasswordLogin({ ...target, password }));
    } catch (e) {
      setError(errorMessage(e, t('auth.errors.invalidCredentials')));
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <>
      <Pressable onPress={() => router.push('/pandit-login')} style={styles.panditLink}>
        <Ionicons name="person-circle-outline" size={20} color={colors.accent} />
        <Text style={styles.panditText}>{t('auth.login.panditLink')}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.accent} />
      </Pressable>
      <T variant="caption" center>
        {t('auth.login.agreePrefix')}{' '}
        <Text style={styles.link} onPress={() => Linking.openURL(`${SITE_URL}/terms-and-conditions`)}>
          {t('auth.login.terms')}
        </Text>{' '}
        {t('auth.login.agreeAnd')}{' '}
        <Text style={styles.link} onPress={() => Linking.openURL(`${SITE_URL}/privacy-policy`)}>
          {t('auth.login.privacy')}
        </Text>
        {t('auth.login.agreeSuffix')}
      </T>
    </>
  );

  if (step === 'code' && !usePassword) {
    return (
      <AuthShell title={t('auth.otp.title')} subtitle={t('auth.otp.sentTo', { target: identifier })} footer={footer}>
        <ErrorBox message={error} />
        {devCode ? <Notice tone="info" message={t('auth.otp.devMode', { code: devCode })} /> : null}
        <OtpInput value={code} onChange={setCode} length={OTP_LENGTH} />
        <Input
          label={t('auth.otp.nameLabel')}
          icon="person-outline"
          placeholder={t('auth.otp.namePlaceholder')}
          value={name}
          onChangeText={setName}
        />
        <Button title={t('auth.otp.verify')} loading={loading} disabled={code.length < OTP_LENGTH} onPress={verifyOtp} />
        <View style={styles.codeActions}>
          <Pressable onPress={reset} hitSlop={8} style={styles.inline}>
            <Ionicons name="create-outline" size={16} color={colors.accent} />
            <Text style={styles.linkStrong}>{channel === 'phone' ? t('auth.otp.changeNumber') : t('auth.otp.changeEmail')}</Text>
          </Pressable>
          <Pressable disabled={resendIn > 0 || loading} onPress={requestOtp} hitSlop={8}>
            <Text style={[styles.linkStrong, resendIn > 0 && { color: colors.muted }]}>
              {resendIn > 0
                ? t('auth.otp.resendIn', { time: `0:${String(resendIn).padStart(2, '0')}` })
                : t('auth.otp.resend')}
            </Text>
          </Pressable>
        </View>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.login.welcome')} subtitle={t('auth.login.tagline')} footer={footer}>
      <View style={{ gap: 4 }}>
        <T variant="h2">{usePassword ? t('auth.login.titlePassword') : t('auth.login.titleOtp')}</T>
        <T variant="caption">
          {usePassword ? t('auth.login.leadPassword') : t('auth.login.leadOtp')}
        </T>
      </View>

      {PHONE_LOGIN_ENABLED ? (
        <Segmented<Channel>
          options={[
            { value: 'phone', label: t('auth.login.tabMobile') },
            { value: 'email', label: t('auth.login.tabEmail') },
          ]}
          value={channel}
          onChange={(c) => {
            setChannel(c);
            reset();
          }}
        />
      ) : null}

      <ErrorBox message={error} />

      {channel === 'phone' ? (
        <View style={styles.phoneRow}>
          <View style={styles.prefix}>
            <Text style={styles.prefixText}>🇮🇳 +91</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Input
              placeholder={t('auth.login.mobilePlaceholder')}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={10}
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/[^\d]/g, ''))}
            />
          </View>
        </View>
      ) : (
        <Input
          icon="mail-outline"
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
      )}

      {usePassword ? (
        <Input icon="lock-closed-outline" placeholder={t('auth.login.passwordPlaceholder')} secureTextEntry value={password} onChangeText={setPassword} />
      ) : null}

      <Button
        title={usePassword ? t('auth.login.signIn') : t('auth.login.getOtp')}
        iconRight="arrow-forward"
        loading={loading}
        disabled={!identifier || (channel === 'phone' && identifier.length < 10) || (usePassword && !password)}
        onPress={usePassword ? passwordLogin : requestOtp}
      />

      <Pressable
        onPress={() => {
          setUsePassword((v) => !v);
          reset();
        }}
        style={{ alignSelf: 'center' }}
        hitSlop={8}
      >
        <Text style={styles.linkStrong}>{usePassword ? t('auth.login.useOtpInstead') : t('auth.login.signInWithPassword')}</Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  phoneRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  prefix: {
    height: 51,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: '#FCFAF7',
    justifyContent: 'center',
  },
  prefixText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.foreground },
  codeActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { fontFamily: fonts.semibold, color: colors.accent },
  linkStrong: { fontFamily: fonts.bold, fontSize: 14, color: colors.accent },
  panditLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  panditText: { fontFamily: fonts.bold, fontSize: 14, color: colors.accent },
});
