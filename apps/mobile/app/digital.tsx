import Ionicons from '@expo/vector-icons/Ionicons';
import { PujaLocationType } from '@poozari/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { BrowsePujaList } from '@/components/browse-puja-list';
import { BrowseIntro } from '@/components/browse-ui';
import { Card, T, type IconName } from '@/components/ui';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { colors, fonts, gradients, space } from '@/theme';

const FILTERS = { locationType: PujaLocationType.DIGITAL };

const STEPS: { icon: IconName; title: MessageKey; body: MessageKey }[] = [
  { icon: 'create-outline', title: 'browse.digital.sankalpTitle', body: 'browse.digital.sankalpBody' },
  { icon: 'flame-outline', title: 'browse.digital.performTitle', body: 'browse.digital.performBody' },
  { icon: 'gift-outline', title: 'browse.digital.deliverTitle', body: 'browse.digital.deliverBody' },
];

export default function DigitalScreen() {
  const { t } = useI18n();

  const header = (
    <View style={{ gap: space.md }}>
      <BrowseIntro
        icon="videocam"
        pill={t('browse.digital.pill')}
        title={t('browse.digital.title')}
        lead={t('browse.digital.subtitle')}
      />
      <Card>
        <T variant="h2" style={{ marginBottom: 6 }}>
          {t('browse.digital.howTitle')}
        </T>
        {STEPS.map((step, i) => {
          const last = i === STEPS.length - 1;
          return (
            <View key={step.title} style={styles.step}>
              <View style={styles.rail}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.num}>
                  <Text style={styles.numText}>{i + 1}</Text>
                </LinearGradient>
                {!last ? <View style={styles.line} /> : null}
              </View>
              <View style={[styles.stepBody, !last && { paddingBottom: space.lg }]}>
                <View style={styles.stepLabelRow}>
                  <Ionicons name={step.icon} size={14} color={colors.accent} />
                  <T variant="label" color={colors.accent}>
                    {t('browse.digital.stepLabel', { n: i + 1 })}
                  </T>
                </View>
                <T variant="h3">{t(step.title)}</T>
                <T variant="body" style={{ fontSize: 13 }}>
                  {t(step.body)}
                </T>
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );

  return (
    <BrowsePujaList
      filters={FILTERS}
      header={header}
      listTitle={t('browse.digital.listTitle')}
      emptyText={t('browse.digital.empty')}
    />
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: space.md },
  rail: { alignItems: 'center', width: 32 },
  num: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.extrabold, fontSize: 14, color: '#fff' },
  line: { flex: 1, width: 2, backgroundColor: colors.accentSoft, marginTop: 4 },
  stepBody: { flex: 1, gap: 3, paddingTop: 4 },
  stepLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
