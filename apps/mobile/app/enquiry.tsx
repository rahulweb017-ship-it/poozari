import DateTimePicker from '@react-native-community/datetimepicker';
import type { Puja } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { cleanPhone, FormIntro, FormSection, FormSuccess, hasErrors, isEmail, isPhone } from '@/components/form-kit';
import { FormPujaPicker } from '@/components/form-puja-picker';
import { Button, ErrorBox, Input, Screen, SelectField, StickyFooter, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateLocale, useI18n } from '@/lib/i18n';
import { colors, space } from '@/theme';

const EMPTY = { name: '', phone: '', email: '', pujaSlug: '', preferredDate: '', city: '', message: '' };

function toYmd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function EnquiryScreen() {
  const { t, loc, lang } = useI18n();
  const { user } = useAuth();
  const { puja: pujaParam } = useLocalSearchParams<{ puja?: string }>();

  const [form, setForm] = useState({ ...EMPTY, pujaSlug: pujaParam ?? '' });
  const [pujas, setPujas] = useState<Puja[]>([]);
  const [pujasLoading, setPujasLoading] = useState(true);
  const [pujasError, setPujasError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const loadPujas = useCallback(() => {
    setPujasLoading(true);
    setPujasError('');
    api
      .listPujas()
      .then(setPujas)
      .catch((e) => setPujasError(errorMessage(e, t('forms.enquiry.loadFailed'))))
      .finally(() => setPujasLoading(false));
  }, [t]);

  useEffect(loadPujas, [loadPujas]);

  useEffect(() => {
    if (pujaParam) setForm((f) => ({ ...f, pujaSlug: pujaParam }));
  }, [pujaParam]);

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
  const chosen = pujas.find((p) => p.slug === form.pujaSlug);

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
      const city = form.city.trim();
      await api.submitEnquiry({
        name: form.name.trim(),
        phone: cleanPhone(form.phone),
        ...(email ? { email } : {}),
        // The inbox is read in English, so the subject and title stay English.
        subject: chosen ? `Enquiry: ${chosen.title}` : 'Puja enquiry',
        message: form.message.trim(),
        ...(form.pujaSlug ? { pujaSlug: form.pujaSlug, pujaTitle: chosen?.title ?? '' } : {}),
        ...(form.preferredDate ? { preferredDate: form.preferredDate } : {}),
        ...(city ? { city } : {}),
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

  const pujaLabel = form.pujaSlug ? (chosen ? loc(chosen, 'title') : form.pujaSlug) : '';
  const dateLabel = form.preferredDate
    ? new Date(`${form.preferredDate}T00:00:00`).toLocaleDateString(dateLocale(lang), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  if (done) {
    return (
      <Screen>
        <FormSuccess
          heading={t('forms.enquiry.successHeading')}
          body={t('forms.enquiry.successBody')}
          againLabel={t('forms.enquiry.sendAnother')}
          onAgain={reset}
        />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 130 }}>
        <FormIntro icon="chatbubbles" title={t('forms.enquiry.title')} body={t('forms.enquiry.lead')} />
        <ErrorBox message={error} />

        <FormSection icon="person" title={t('forms.shared.yourDetails')} subtitle={t('forms.shared.yourDetailsSub')}>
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
        </FormSection>

        <FormSection icon="flame" title={t('forms.enquiry.pujaSection')} subtitle={t('forms.enquiry.pujaSectionSub')}>
          <SelectField
            label={t('forms.enquiry.pujaLabel')}
            icon="flower-outline"
            value={pujaLabel}
            placeholder={t('forms.enquiry.pujaAny')}
            onPress={() => setPickerOpen(true)}
          />
          <View style={{ gap: 6 }}>
            <SelectField
              label={t('forms.enquiry.preferredDateLabel')}
              icon="calendar-outline"
              value={dateLabel}
              placeholder={t('forms.enquiry.chooseDate')}
              onPress={() => setShowDate(true)}
            />
            {form.preferredDate ? (
              <Pressable onPress={() => set('preferredDate')('')} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
                <T variant="caption" color={colors.accent}>
                  {t('common.actions.clear')}
                </T>
              </Pressable>
            ) : null}
          </View>
          {showDate ? (
            <DateTimePicker
              mode="date"
              minimumDate={new Date()}
              value={form.preferredDate ? new Date(`${form.preferredDate}T00:00:00`) : new Date()}
              onChange={(event, date) => {
                setShowDate(false);
                if (event.type === 'set' && date) set('preferredDate')(toYmd(date));
              }}
            />
          ) : null}
          <Input
            label={t('forms.enquiry.cityLabel')}
            icon="location-outline"
            placeholder={t('forms.enquiry.cityPlaceholder')}
            autoCapitalize="words"
            value={form.city}
            onChangeText={set('city')}
          />
        </FormSection>

        <FormSection icon="create" title={t('forms.enquiry.detailsSection')}>
          <Input
            label={`${t('forms.enquiry.detailsLabel')} *`}
            multiline
            numberOfLines={6}
            maxLength={4000}
            style={{ minHeight: 140 }}
            placeholder={t('forms.enquiry.detailsPlaceholder')}
            value={form.message}
            onChangeText={set('message')}
            error={err('message')}
          />
        </FormSection>
      </Screen>

      <StickyFooter>
        <Button
          title={submitting ? t('forms.shared.sending') : t('forms.enquiry.submit')}
          icon="paper-plane"
          loading={submitting}
          onPress={submit}
          style={{ flex: 1 }}
        />
      </StickyFooter>

      <FormPujaPicker
        visible={pickerOpen}
        pujas={pujas}
        loading={pujasLoading}
        error={pujasError}
        selected={form.pujaSlug}
        onRetry={loadPujas}
        onClose={() => setPickerOpen(false)}
        onSelect={(p) => {
          set('pujaSlug')(p?.slug ?? '');
          setPickerOpen(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}
