import Ionicons from '@expo/vector-icons/Ionicons';
import type { Puja } from '@poozari/shared';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PujaImage } from '@/components/puja-card';
import { Button, ErrorBox, IconButton, Input, Loading, T } from '@/components/ui';
import { absoluteUrl } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { locationLabel } from '@/lib/labels';
import { colors, radius, space } from '@/theme';

/** Full-screen searchable list of pujas; picking "not sure" passes null. */
export function FormPujaPicker({
  visible,
  pujas,
  loading,
  error,
  selected,
  onRetry,
  onSelect,
  onClose,
}: {
  visible: boolean;
  pujas: Puja[];
  loading: boolean;
  error: string;
  selected: string;
  onRetry: () => void;
  onSelect: (puja: Puja | null) => void;
  onClose: () => void;
}) {
  const { t, loc } = useI18n();
  const [q, setQ] = useState('');

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return pujas;
    // Match both scripts so a Hindi reader can type either.
    return pujas.filter((p) => `${p.title} ${p.titleHi ?? ''}`.toLowerCase().includes(needle));
  }, [pujas, q]);

  function pick(puja: Puja | null) {
    onSelect(puja);
    setQ('');
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <T variant="h2" style={{ flex: 1 }}>
            {t('forms.enquiry.choosePuja')}
          </T>
          <IconButton icon="close" onPress={onClose} background={colors.line} />
        </View>
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
          <Input
            icon="search"
            placeholder={t('forms.enquiry.searchPujas')}
            value={q}
            onChangeText={setQ}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        {loading && pujas.length === 0 ? (
          <Loading />
        ) : (
          <FlatList
            data={results}
            keyExtractor={(p) => p.slug}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40, gap: space.sm }}
            ListHeaderComponent={
              <View style={{ gap: space.sm }}>
                {error ? (
                  <View style={{ gap: space.sm, marginBottom: space.sm }}>
                    <ErrorBox message={error} />
                    <Button title={t('common.actions.retry')} variant="secondary" size="md" icon="refresh" onPress={onRetry} />
                  </View>
                ) : null}
                {!q.trim() ? (
                  <Option
                    active={!selected}
                    onPress={() => pick(null)}
                    leading={
                      <View style={[styles.thumb, styles.anyIcon]}>
                        <Ionicons name="help-circle-outline" size={24} color={colors.accent} />
                      </View>
                    }
                    title={t('forms.enquiry.pujaAny')}
                  />
                ) : null}
              </View>
            }
            ListEmptyComponent={
              q.trim() ? (
                <T variant="body" center style={{ paddingVertical: space.xl }}>
                  {t('forms.enquiry.noMatch', { q: q.trim() })}
                </T>
              ) : undefined
            }
            renderItem={({ item }) => (
              <Option
                active={item.slug === selected}
                onPress={() => pick(item)}
                leading={<PujaImage uri={absoluteUrl(item.imageUrl)} style={styles.thumb} width={48} />}
                title={loc(item, 'title')}
                caption={locationLabel(item.locationType)}
              />
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

function Option({
  active,
  onPress,
  leading,
  title,
  caption,
}: {
  active: boolean;
  onPress: () => void;
  leading: React.ReactNode;
  title: string;
  caption?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={[styles.option, active && styles.optionActive]}
    >
      {leading}
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" numberOfLines={2}>
          {title}
        </T>
        {caption ? <T variant="caption">{caption}</T> : null}
      </View>
      {active ? <Ionicons name="checkmark-circle" size={22} color={colors.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
  },
  optionActive: { borderColor: colors.accent, backgroundColor: '#FFFBF7' },
  thumb: { width: 48, height: 48, borderRadius: radius.sm },
  anyIcon: { backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
