import { UserRole } from '@poozari/shared';
import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabIcon, tabScreenOptions } from '@/components/tab-icon';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { askForPush } from '@/lib/push';

export default function PanditTabs() {
  const { user, ready } = useAuth();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const isPandit = user?.role === UserRole.PANDIT;

  // New bookings arrive by push, so this is where a pandit is asked to allow it.
  useEffect(() => {
    if (ready && isPandit) askForPush(lang);
  }, [ready, isPandit]);

  if (!ready) return <Loading />;
  if (user?.role !== UserRole.PANDIT) return <Redirect href="/pandit-login" />;

  return (
    <Tabs
      screenOptions={{
        ...tabScreenOptions,
        tabBarStyle: { ...tabScreenOptions.tabBarStyle, height: 66 + insets.bottom, paddingBottom: insets.bottom },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('pandit.tabs.bookingsTitle'), tabBarLabel: t('pandit.tabs.bookings'), tabBarIcon: ({ focused }) => <TabIcon icon="clipboard" focused={focused} /> }}
      />
      <Tabs.Screen
        name="live"
        options={{ title: t('pandit.tabs.liveTitle'), tabBarLabel: t('pandit.tabs.live'), tabBarIcon: ({ focused }) => <TabIcon icon="radio" focused={focused} /> }}
      />
      <Tabs.Screen
        name="earnings"
        options={{ title: t('pandit.tabs.earnings'), tabBarIcon: ({ focused }) => <TabIcon icon="wallet" focused={focused} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('pandit.tabs.profile'), headerShown: false, tabBarIcon: ({ focused }) => <TabIcon icon="person" focused={focused} /> }}
      />
    </Tabs>
  );
}
