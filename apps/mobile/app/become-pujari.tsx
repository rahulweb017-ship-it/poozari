import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import {
  cleanPhone,
  FormIntro,
  FormSection,
  FormSuccess,
  hasErrors,
  isEmail,
  isPhone,
  splitCommaList,
} from '@/components/form-kit';
import { Button, Card, ErrorBox, Input, Screen, StickyFooter, T, type IconName } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import type { MessageKey } from '@/i18n';
import { colors, space } from '@/theme';

const EMPTY = {
  fullName: '',
  phone: '',
  email: '',
  city: '',
  state: '',
  pincode: '',
  experienceYears: '',
  lineage: '',
  specializations: '',
  languages: '',
  about: '',
};

const WHY: { icon: IconName; title: MessageKey; body: MessageKey }[] = [
  { icon: 'location', title: 'forms.pujari.why1Title', body: 'forms.pujari.why1Body' },
  { icon: 'wallet', title: 'forms.pujari.why2Title', body: 'forms.pujari.why2Body' },
  { icon: 'phone-portrait', title: 'forms.pujari.why3Title', body: 'forms.pujari.why3Body' },
  { icon: 'ribbon', title: 'forms.pujari.why4Title', body: 'forms.pujari.why4Body' },
];

const EXPECT: MessageKey[] = ['forms.pujari.expect1', 'forms.pujari.expect2', 'forms.pujari.expect3', 'forms.pujari.expect4'];

export default function BecomePujariScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const prefill = useCallback(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      fullName: f.fullName || user.name || '',
      phone: f.phone || user.phone || '',
      email: f.email || user.email || '',
    }));
  }, [user]);

  useEffect(prefill, [prefill]);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const years = form.experienceYears.trim() ? Number(form.experienceYears) : 0;

  const errors = {
    fullName: !form.fullName.trim()
      ? t('common.errors.required')
      : form.fullName.trim().length < 2
        ? t('forms.shared.nameShort')
        : undefined,
    phone: !form.phone.trim() ? t('common.errors.required') : !isPhone(form.phone) ? t('common.errors.phone') : undefined,
    email: !form.email.trim() ? t('common.errors.required') : !isEmail(form.email) ? t('common.errors.email') : undefined,
    city: !form.city.trim()
      ? t('common.errors.required')
      : form.city.trim().length < 2
        ? t('forms.pujari.cityShort')
        : undefined,
    pincode: form.pincode && !/^\d{6}$/.test(form.pincode) ? t('common.errors.pincode') : undefined,
    experienceYears:
      !Number.isInteger(years) || years < 0 || years > 80 ? t('forms.pujari.experienceError') : undefined,
  };
  const err = (k: keyof typeof errors) => (attempted ? errors[k] : undefined);

  async function submit() {
    setAttempted(true);
    if (hasErrors(errors)) {
      setError(t('common.errors.fillHighlighted'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await api.submitPanditApplication({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: cleanPhone(form.phone),
        city: form.city.trim(),
        state: form.state.trim(),
        ...(form.pincode ? { pincode: form.pincode } : {}),
        experienceYears: years,
        specializations: splitCommaList(form.specializations),
        languages: splitCommaList(form.languages),
        lineage: form.lineage.trim(),
        about: form.about.trim(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setDone(true);
    } catch (e) {
      setError(errorMessage(e, t('common.errors.generic')));
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setForm(EMPTY);
    setAttempted(false);
    setError('');
    setDone(false);
    prefill();
  }

  if (done) {
    return (
      <Screen>
        <FormSuccess
          heading={t('forms.pujari.successHeading')}
          body={t('forms.pujari.successBody')}
          againLabel={t('forms.pujari.applyAnother')}
          onAgain={reset}
        />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 130 }}>
        <FormIntro icon="flower" title={t('forms.pujari.title')} body={t('forms.pujari.lead')} />

        <View style={{ gap: space.md }}>
          <T variant="h2">{t('forms.pujari.whyHeading')}</T>
          {WHY.map((w) => (
            <Card key={w.title} style={styles.why}>
              <View style={styles.whyIcon}>
                <Ionicons name={w.icon} size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <T variant="h3">{t(w.title)}</T>
                <T variant="body">{t(w.body)}</T>
              </View>
            </Card>
          ))}
        </View>

        <Card style={{ gap: space.md }}>
          <T variant="h2">{t('forms.pujari.expectHeading')}</T>
          {EXPECT.map((key) => (
            <View key={key} style={styles.expect}>
              <Ionicons name="checkmark-circle" size={20} color={colors.success} style={{ marginTop: 1 }} />
              <T variant="body" style={{ flex: 1 }}>
                {t(key)}
              </T>
            </View>
          ))}
        </Card>

        <T variant="h2" style={{ marginTop: space.sm }}>
          {t('forms.pujari.formHeading')}
        </T>
        <ErrorBox message={error} />

        <FormSection icon="person" title={t('forms.shared.yourDetails')} subtitle={t('forms.shared.yourDetailsSub')}>
          <Input
            label={`${t('forms.pujari.fullName')} *`}
            icon="person-outline"
            autoCapitalize="words"
            autoComplete="name"
            value={form.fullName}
            onChangeText={set('fullName')}
            error={err('fullName')}
          />
          <Input
            label={`${t('forms.shared.phone')} *`}
            icon="call-outline"
            keyboardType="phone-pad"
            autoComplete="tel"
            placeholder={t('forms.shared.phonePlaceholder')}
            maxLength={16}
            value={form.phone}
            onChangeText={set('phone')}
            error={err('phone')}
          />
          <Input
            label={`${t('forms.shared.email')} *`}
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={form.email}
            onChangeText={set('email')}
            error={err('email')}
          />
        </FormSection>

        <FormSection icon="location" title={t('forms.pujari.serviceSection')}>
          <Input
            label={`${t('forms.shared.city')} *`}
            icon="business-outline"
            autoCapitalize="words"
            value={form.city}
            onChangeText={set('city')}
            error={err('city')}
          />
          <View style={styles.pair}>
            <View style={{ flex: 1.3 }}>
              <Input label={t('forms.shared.state')} autoCapitalize="words" value={form.state} onChangeText={set('state')} />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label={t('forms.shared.pincode')}
                keyboardType="number-pad"
                maxLength={6}
                value={form.pincode}
                onChangeText={(v) => set('pincode')(v.replace(/\D/g, ''))}
                error={err('pincode')}
              />
            </View>
          </View>
        </FormSection>

        <FormSection icon="book" title={t('forms.pujari.practiceSection')}>
          <Input
            label={t('forms.pujari.experienceLabel')}
            icon="time-outline"
            keyboardType="number-pad"
            maxLength={2}
            placeholder="0"
            value={form.experienceYears}
            onChangeText={(v) => set('experienceYears')(v.replace(/\D/g, ''))}
            error={err('experienceYears')}
          />
          <Input
            label={t('forms.pujari.lineageLabel')}
            icon="git-branch-outline"
            placeholder={t('forms.pujari.lineagePlaceholder')}
            maxLength={500}
            value={form.lineage}
            onChangeText={set('lineage')}
          />
          <Input
            label={t('forms.pujari.specializationsLabel')}
            icon="flame-outline"
            placeholder={t('forms.pujari.specializationsPlaceholder')}
            hint={t('forms.pujari.listHint')}
            value={form.specializations}
            onChangeText={set('specializations')}
          />
          <Input
            label={t('forms.pujari.languagesLabel')}
            icon="language-outline"
            placeholder={t('forms.pujari.languagesPlaceholder')}
            hint={t('forms.pujari.listHint')}
            value={form.languages}
            onChangeText={set('languages')}
          />
          <Input
            label={t('forms.pujari.aboutLabel')}
            multiline
            numberOfLines={5}
            maxLength={4000}
            style={{ minHeight: 120 }}
            placeholder={t('forms.pujari.aboutPlaceholder')}
            value={form.about}
            onChangeText={set('about')}
          />
        </FormSection>
      </Screen>

      <StickyFooter>
        <Button
          title={submitting ? t('forms.shared.sending') : t('forms.pujari.submit')}
          icon="checkmark-circle"
          loading={submitting}
          onPress={submit}
          style={{ flex: 1 }}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  why: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  whyIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expect: { flexDirection: 'row', gap: 10 },
  pair: { flexDirection: 'row', gap: 10 },
});
