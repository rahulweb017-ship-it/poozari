import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import type { IconName } from './ui';
import { colors, fonts, shadow } from '@/theme';

export function TabIcon({ icon, focused }: { icon: IconName; focused: boolean }) {
  const name = (focused ? icon : `${icon}-outline`) as IconName;
  return (
    <View
      style={{
        width: 46,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.accentSoft : 'transparent',
      }}
    >
      <Ionicons name={name} size={21} color={focused ? colors.accent : colors.muted} />
    </View>
  );
}

export const tabScreenOptions = {
  tabBarActiveTintColor: colors.accent,
  tabBarInactiveTintColor: colors.muted,
  tabBarStyle: {
    backgroundColor: colors.card,
    borderTopWidth: 0,
    height: 66,
    paddingTop: 8,
    ...shadow.raised,
  },
  tabBarItemStyle: { paddingBottom: 6 },
  tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: false,
  headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18, color: colors.foreground },
  headerTitleAlign: 'left' as const,
};
