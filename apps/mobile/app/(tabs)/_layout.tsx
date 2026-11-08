import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabIcon, tabScreenOptions } from '@/components/tab-icon';
import { useI18n } from '@/lib/i18n';

export default function DevoteeTabs() {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <Tabs
      screenOptions={{
        ...tabScreenOptions,
        tabBarStyle: { ...tabScreenOptions.tabBarStyle, height: 66 + insets.bottom, paddingBottom: insets.bottom },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('common.tabs.home'), headerShown: false, tabBarIcon: ({ focused }) => <TabIcon icon="home" focused={focused} /> }}
      />
      <Tabs.Screen
        name="shop"
        options={{ title: t('common.tabs.shop'), headerShown: false, tabBarIcon: ({ focused }) => <TabIcon icon="bag-handle" focused={focused} /> }}
      />
      <Tabs.Screen
        name="live"
        options={{
          title: t('common.tabs.liveTitle'),
          tabBarLabel: t('common.tabs.live'),
          tabBarIcon: ({ focused }) => <TabIcon icon="radio" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t('common.tabs.bookingsTitle'),
          tabBarLabel: t('common.tabs.bookings'),
          tabBarIcon: ({ focused }) => <TabIcon icon="calendar" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: t('common.tabs.account'), headerShown: false, tabBarIcon: ({ focused }) => <TabIcon icon="person" focused={focused} /> }}
      />
    </Tabs>
  );
}
