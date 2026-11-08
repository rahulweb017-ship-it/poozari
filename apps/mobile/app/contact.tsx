import Ionicons from '@expo/vector-icons/Ionicons';
import { formatWhatsappNumber, normalizeWhatsappNumber, whatsappLink } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { cleanPhone, FormIntro, FormSection, FormSuccess, hasErrors, isEmail, isPhone } from '@/components/form-kit';
import { Button, Card, Divider, ErrorBox, Input, Screen, StickyFooter, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, radius, space } from '@/theme';

/** Same default as the website (apps/web/src/lib/whatsapp.ts); it is also the support line. */
const SUPPORT_NUMBER = process.env.EXPO_PUBLIC_WHATSAPP_NUMBER?.trim() || '+919041699200';
const WHATSAPP_GREEN = '#25D366';

const EMPTY = { name: '', phone: '', email: '', subject: '', message: '' };

export default function ContactScreen() {
  const { t, lang } = useI18n();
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
      name: f.name || user.name || '',
      phone: f.phone || user.phone || '',
      email: f.email || user.email || '',
    }));
  }, [user]);

  useEffect(prefill, [prefill]);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const errors = {
    name: !form.name.trim()
      ? t('common.errors.required')
      : form.name.trim().length < 2
        ? t('forms.shared.nameShort')
        : undefined,
    phone: !form.phone.trim() ? t('common.errors.required') : !isPhone(form.phone) ? t('common.errors.phone') : undefined,
    email: form.email.trim() && !isEmail(form.email) ? t('common.errors.email') : undefined,
    message: !form.message.trim()
      ? t('common.errors.required')
      : form.message.trim().length < 10
        ? t('forms.shared.messageShort')
        : undefined,
  };
  const err = (k: keyof typeof errors) => (attempted ? errors[k] : undefined);

  async function open(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(t('forms.contact.openFailed'), formatWhatsappNumber(SUPPORT_NUMBER));
    }
  }

  async function submit() {
    setAttempted(true);
    if (hasErrors(errors)) {
      setError(t('common.errors.fillHighlighted'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const email = form.email.trim();
      const subject = form.subject.trim();
      await api.submitContact({
        name: form.name.trim(),
        phone: cleanPhone(form.phone),
        ...(email ? { email } : {}),
        ...(subject ? { subject } : {}),
        message: form.message.trim(),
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
          heading={t('forms.contact.successHeading')}
          body={t('forms.contact.successBody')}
          againLabel={t('forms.contact.sendAnother')}
          onAgain={reset}
        />
      </Screen>
    );
  }

  const display = formatWhatsappNumber(SUPPORT_NUMBER);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 130 }}>
        <FormIntro icon="headset" title={t('forms.contact.title')} body={t('forms.contact.lead')} />

        <Card style={{ gap: space.md }}>
          <View style={styles.channelHead}>
            <View style={[styles.channelIcon, { backgroundColor: '#E7F9EE' }]}>
              <Ionicons name="logo-whatsapp" size={22} color={WHATSAPP_GREEN} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">WhatsApp</T>
              <T variant="bodyStrong" style={styles.number}>
                {display}
              </T>
            </View>
          </View>
          <T variant="body">{t('forms.contact.whatsappBlurb')}</T>
          <Pressable
            onPress={() => open(whatsappLink(SUPPORT_NUMBER, { kind: 'general' }, lang))}
            style={({ pressed }) => [styles.whatsappButton, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="logo-whatsapp" size={19} color="#fff" />
            <T variant="bodyStrong" color="#fff" style={{ fontFamily: fonts.bold }}>
              {t('forms.contact.openChat')}
            </T>
          </Pressable>
        </Card>

        <Card style={{ gap: space.md }}>
          <View style={styles.channelHead}>
            <View style={styles.channelIcon}>
              <Ionicons name="call" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h3">{t('forms.contact.callTitle')}</T>
              <T variant="caption">{t('forms.contact.callBody')}</T>
            </View>
          </View>
          <Button
            title={`${t('forms.contact.callAction')} · ${display}`}
            variant="outline"
            size="md"
            icon="call-outline"
            onPress={() => open(`tel:+${normalizeWhatsappNumber(SUPPORT_NUMBER)}`)}
          />
          <Divider />
          <View style={styles.hoursRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">{t('forms.contact.hours')}</T>
              <T variant="bodyStrong">{t('forms.contact.hoursValue')}</T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">{t('forms.contact.responseTime')}</T>
              <T variant="bodyStrong">{t('forms.contact.responseTimeValue')}</T>
            </View>
          </View>
        </Card>

        <Card onPress={() => router.push('/enquiry')} style={styles.enquiryCard}>
          <View style={[styles.channelIcon, { backgroundColor: '#fff' }]}>
            <Ionicons name="flame" size={20} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{t('forms.contact.enquiryPrompt')}</T>
            <T variant="caption" color={colors.accent}>
              {t('forms.contact.enquiryLink')}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.accent} />
        </Card>

        <ErrorBox message={error} />

        <FormSection icon="mail" title={t('forms.contact.formHeading')} subtitle={t('forms.shared.yourDetailsSub')}>
          <Input
            label={`${t('forms.shared.name')} *`}
            icon="person-outline"
            autoCapitalize="words"
            autoComplete="name"
            value={form.name}
            onChangeText={set('name')}
            error={err('name')}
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
            label={t('forms.shared.email')}
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={form.email}
            onChangeText={set('email')}
            error={err('email')}
          />
          <Input
            label={t('forms.shared.subject')}
            icon="pricetag-outline"
            placeholder={t('forms.contact.subjectPlaceholder')}
            maxLength={200}
            value={form.subject}
            onChangeText={set('subject')}
          />
          <Input
            label={`${t('forms.shared.message')} *`}
            multiline
            numberOfLines={6}
            maxLength={4000}
            style={{ minHeight: 140 }}
            placeholder={t('forms.contact.messagePlaceholder')}
            value={form.message}
            onChangeText={set('message')}
            error={err('message')}
          />
        </FormSection>
      </Screen>

      <StickyFooter>
        <Button
          title={submitting ? t('forms.shared.sending') : t('forms.contact.submit')}
          icon="paper-plane"
          loading={submitting}
          onPress={submit}
          style={{ flex: 1 }}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  channelHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontFamily: fonts.extrabold, fontSize: 16 },
  whatsappButton: {
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: WHATSAPP_GREEN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  hoursRow: { flexDirection: 'row', gap: space.md },
  enquiryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accentSoft },
});
