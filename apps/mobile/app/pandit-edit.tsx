import { UserRole, type City } from '@poozari/shared';
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { cleanPhone, isPhone, splitCommaList } from '@/components/form-kit';
import { Button, Card, Chip, ErrorBox, Input, Screen, Skeleton, StickyFooter, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space } from '@/theme';

const EMPTY = {
  displayName: '',
  phone: '',
  experienceYears: '0',
  bio: '',
  specializations: '',
  servicePincodes: '',
  serviceCityIds: [] as string[],
};

export default function PanditEditScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [cities, setCities] = useState<City[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.panditProfile(), api.listCities().catch(() => [] as City[])])
      .then(([p, cityRows]) => {
        setCities(cityRows);
        setForm({
          displayName: p.displayName,
          phone: p.phone,
          experienceYears: String(p.experienceYears),
          bio: p.bio,
          specializations: p.specializations.join(', '),
          servicePincodes: p.servicePincodes.join(', '),
          serviceCityIds: p.serviceCityIds,
        });
        setLoaded(true);
      })
      .catch((e) => setError(errorMessage(e, t('pandit.profile.loadFailed'))));
  }, []);

  if (user?.role !== UserRole.PANDIT) return <Redirect href="/pandit-login" />;

  const set = (k: Exclude<keyof typeof form, 'serviceCityIds'>) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const nameError = form.displayName && form.displayName.trim().length < 2 ? t('pandit.edit.nameError') : undefined;
  const phoneError = form.phone && !isPhone(form.phone) ? t('pandit.edit.phoneError') : undefined;

  function toggleCity(id: string) {
    setForm((f) => ({
      ...f,
      serviceCityIds: f.serviceCityIds.includes(id) ? f.serviceCityIds.filter((c) => c !== id) : [...f.serviceCityIds, id],
    }));
  }

  async function save() {
    setSaving(true);
    setError('');
    try {
      await api.panditUpdateProfile({
        displayName: form.displayName.trim(),
        phone: cleanPhone(form.phone),
        experienceYears: Math.min(80, Math.max(0, Number(form.experienceYears) || 0)),
        bio: form.bio.trim(),
        specializations: splitCommaList(form.specializations),
        servicePincodes: splitCommaList(form.servicePincodes),
        serviceCityIds: form.serviceCityIds,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } catch (e) {
      setError(errorMessage(e, t('pandit.edit.saveFailed')));
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ paddingBottom: 120 }}>
        <T variant="body">{t('pandit.edit.lead')}</T>
        <ErrorBox message={error} />

        {!loaded ? (
          error ? null : (
            <View style={{ gap: space.lg }}>
              <Skeleton height={260} radius={radius.lg} />
              <Skeleton height={200} radius={radius.lg} />
            </View>
          )
        ) : (
          <>
            <Card style={{ gap: space.lg }}>
              <Input
                label={t('pandit.edit.displayName')}
                icon="person-outline"
                autoCapitalize="words"
                value={form.displayName}
                onChangeText={set('displayName')}
                error={nameError}
              />
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ flex: 3 }}>
                  <Input
                    label={t('pandit.edit.phone')}
                    icon="call-outline"
                    keyboardType="phone-pad"
                    value={form.phone}
                    onChangeText={set('phone')}
                    error={phoneError}
                  />
                </View>
                <View style={{ flex: 2 }}>
                  <Input
                    label={t('pandit.edit.experience')}
                    keyboardType="number-pad"
                    maxLength={2}
                    value={form.experienceYears}
                    onChangeText={(v) => set('experienceYears')(v.replace(/\D/g, ''))}
                  />
                </View>
              </View>
              <Input label={t('pandit.edit.bio')} multiline value={form.bio} onChangeText={set('bio')} />
            </Card>

            <Card style={{ gap: space.lg }}>
              <Input
                label={t('pandit.edit.specializations')}
                icon="ribbon-outline"
                value={form.specializations}
                onChangeText={set('specializations')}
                hint={t('pandit.edit.specializationsHint')}
              />
              <Input
                label={t('pandit.edit.pincodes')}
                icon="location-outline"
                keyboardType="numbers-and-punctuation"
                value={form.servicePincodes}
                onChangeText={set('servicePincodes')}
                hint={t('pandit.edit.pincodesHint')}
              />
              {cities.length ? (
                <View style={{ gap: 8 }}>
                  <T variant="label">{t('pandit.edit.cities')}</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {cities.map((c) => (
                      <Chip
                        key={c.id}
                        label={c.name}
                        icon={form.serviceCityIds.includes(c.id) ? 'checkmark' : undefined}
                        active={form.serviceCityIds.includes(c.id)}
                        onPress={() => toggleCity(c.id)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </Card>
          </>
        )}
      </Screen>
      <StickyFooter>
        <Button
          title={t('pandit.edit.save')}
          icon="checkmark"
          loading={saving}
          disabled={!loaded || form.displayName.trim().length < 2 || !form.phone || Boolean(phoneError)}
          onPress={save}
          style={{ flex: 1 }}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}
