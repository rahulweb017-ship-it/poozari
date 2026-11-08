import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, SelectField, type IconName } from '@/components/ui';
import { dateLocale, useI18n } from '@/lib/i18n';
import { colors, radius, space } from '@/theme';

function toYmd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const fromYmd = (ymd: string) => new Date(`${ymd}T00:00:00`);

/**
 * A date form field that stores `YYYY-MM-DD`. Android shows the system dialog,
 * which closes itself. iOS has no dialog, so its calendar sits in a bottom sheet
 * and the choice is only applied on Done.
 */
export function DateField({
  label,
  icon = 'calendar-outline',
  placeholder,
  value,
  onChange,
  minimumDate,
}: {
  label?: string;
  icon?: IconName;
  placeholder: string;
  value: string;
  onChange: (ymd: string) => void;
  minimumDate?: Date;
}) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(new Date());

  const display = value
    ? fromYmd(value).toLocaleDateString(dateLocale(lang), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  function show() {
    setDraft(value ? fromYmd(value) : new Date());
    setOpen(true);
  }

  return (
    <>
      <SelectField label={label} icon={icon} value={display} placeholder={placeholder} onPress={show} />
      {open && Platform.OS !== 'ios' ? (
        <DateTimePicker
          mode="date"
          minimumDate={minimumDate}
          value={draft}
          onChange={(event, date) => {
            setOpen(false);
            if (event.type === 'set' && date) onChange(toYmd(date));
          }}
        />
      ) : null}
      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t('common.actions.cancel')} />
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <DateTimePicker
              mode="date"
              display="inline"
              themeVariant="light"
              accentColor={colors.accent}
              locale={dateLocale(lang)}
              minimumDate={minimumDate}
              value={draft}
              onChange={(_event, date) => {
                if (date) setDraft(date);
              }}
            />
            <View style={styles.actions}>
              <Button
                title={t('common.actions.cancel')}
                variant="outline"
                size="md"
                style={{ flex: 1 }}
                onPress={() => setOpen(false)}
              />
              <Button
                title={t('common.actions.done')}
                size="md"
                style={{ flex: 1 }}
                onPress={() => {
                  onChange(toYmd(draft));
                  setOpen(false);
                }}
              />
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    gap: space.md,
  },
  actions: { flexDirection: 'row', gap: space.md },
});
