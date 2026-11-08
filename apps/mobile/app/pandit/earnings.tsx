import { formatInr, type PanditEarning, type PanditEarningsSummary, type Settlement } from '@poozari/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBox,
  Ionicons,
  SectionHeader,
  Segmented,
  Skeleton,
  StatTile,
  T,
} from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/labels';
import { colors, fonts, gradients, radius, shadow, space } from '@/theme';

type Range = 'week' | 'month' | 'all';

const RANGE_LABEL: Record<Range, MessageKey> = {
  week: 'pandit.earnings.week',
  month: 'pandit.earnings.month',
  all: 'pandit.earnings.all',
};

function ymd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function bounds(range: Range): { from?: string; to?: string } {
  const today = new Date();
  if (range === 'week') {
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    return { from: ymd(monday), to: ymd(today) };
  }
  if (range === 'month') return { from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)), to: ymd(today) };
  return {};
}

export default function PanditEarningsScreen() {
  const { t } = useI18n();
  const [range, setRange] = useState<Range>('month');
  const [summary, setSummary] = useState<PanditEarningsSummary | null>(null);
  const [earnings, setEarnings] = useState<PanditEarning[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const b = bounds(range);
      const [s, e, st] = await Promise.all([
        api.panditEarningsSummary(b),
        api.panditEarnings(b),
        api.panditSettlements(),
      ]);
      setSummary(s);
      setEarnings(e);
      setSettlements(st);
    } catch (e) {
      setError(errorMessage(e, t('pandit.earnings.loadFailed')));
    }
  }, [range]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          colors={[colors.accent]}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <Segmented<Range>
        options={(['week', 'month', 'all'] as Range[]).map((r) => ({ value: r, label: t(RANGE_LABEL[r]) }))}
        value={range}
        onChange={setRange}
      />
      <ErrorBox message={error} />

      {summary ? (
        <>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons name="wallet" size={22} color="#fff" />
            </View>
            <Text style={styles.heroLabel}>{t('pandit.earnings.total', { range: t(RANGE_LABEL[range]).toLowerCase() })}</Text>
            <Text style={styles.heroValue}>{formatInr(summary.totalEarningsInr)}</Text>
            <Text style={styles.heroSub}>
              {summary.completedPujas === 1
                ? t('pandit.earnings.fromOne')
                : t('pandit.earnings.fromMany', { n: summary.completedPujas })}
            </Text>
          </LinearGradient>
          <View style={styles.grid}>
            <StatTile icon="checkmark-circle" label={t('pandit.earnings.paidToYou')} value={formatInr(summary.paidInr)} tone={colors.success} />
            <StatTile icon="hourglass" label={t('pandit.earnings.pendingPayout')} value={formatInr(summary.pendingInr)} tone={colors.warning} />
          </View>
        </>
      ) : !error ? (
        <>
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={100} radius={radius.lg} />
        </>
      ) : null}

      <SectionHeader title={t('pandit.earnings.title')} subtitle={t('pandit.earnings.subtitle')} />
      {earnings.length === 0 ? (
        <Card>
          <EmptyState compact icon="cash-outline" title={t('pandit.earnings.emptyTitle')} text={t('pandit.earnings.emptyText')} />
        </Card>
      ) : (
        <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
          {earnings.map((e, i) => (
            <View key={e.id} style={[styles.line, i > 0 && styles.lineBorder]}>
              <View style={[styles.lineIcon, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="flame" size={17} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="bodyStrong" numberOfLines={1}>
                  {e.pujaTitle}
                </T>
                <T variant="caption" numberOfLines={1}>
                  {e.devoteeName} · {formatDate(e.createdAt)}
                </T>
                <T variant="caption" style={{ fontSize: 11 }}>
                  {t('pandit.earnings.percentOf', { percent: e.percent, amount: formatInr(e.bookingAmountInr) })} · {e.bookingReference}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T variant="price" style={{ fontSize: 15 }}>
                  {formatInr(e.earningInr)}
                </T>
                <Badge label={e.status === 'PAID' ? t('pandit.earnings.paid') : t('pandit.earnings.pending')} tone={e.status === 'PAID' ? 'success' : 'warning'} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <SectionHeader title={t('pandit.earnings.settlementsTitle')} subtitle={t('pandit.earnings.settlementsSubtitle')} />
      {settlements.length === 0 ? (
        <Card>
          <EmptyState compact icon="receipt-outline" title={t('pandit.earnings.settlementsEmptyTitle')} text={t('pandit.earnings.settlementsEmptyText')} />
        </Card>
      ) : (
        <Card padded={false} style={{ gap: 0, overflow: 'hidden' }}>
          {settlements.map((s, i) => (
            <View key={s.id} style={[styles.line, i > 0 && styles.lineBorder]}>
              <View style={[styles.lineIcon, { backgroundColor: s.status === 'PAID' ? colors.successSoft : colors.warningSoft }]}>
                <Ionicons
                  name={s.status === 'PAID' ? 'checkmark-done' : 'time-outline'}
                  size={17}
                  color={s.status === 'PAID' ? colors.success : colors.warning}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="bodyStrong">
                  {formatDate(s.periodStart)} – {formatDate(s.periodEnd)}
                </T>
                <T variant="caption" numberOfLines={2}>
                  {s.earningsCount === 1 ? t('pandit.earnings.pujasOne') : t('pandit.earnings.pujasMany', { n: s.earningsCount })}
                  {s.paidAt ? ` · ${t('pandit.earnings.paidOn', { date: formatDate(s.paidAt) })}` : ''}
                  {s.reference ? ` · ${t('pandit.earnings.ref', { ref: s.reference })}` : ''}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T variant="price" style={{ fontSize: 15 }}>
                  {formatInr(s.totalInr)}
                </T>
                <Badge label={s.status === 'PAID' ? t('pandit.earnings.paid') : t('pandit.earnings.pending')} tone={s.status === 'PAID' ? 'success' : 'warning'} />
              </View>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.xl, gap: 4, ...shadow.raised },
  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroLabel: { fontFamily: fonts.semibold, fontSize: 13, color: 'rgba(255,255,255,0.9)' },
  heroValue: { fontFamily: fonts.extrabold, fontSize: 34, color: '#fff' },
  heroSub: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  grid: { flexDirection: 'row', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  lineBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  lineIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
