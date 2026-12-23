import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CurrencyProvider } from '@/lib/currency';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { syncPushToken, usePushNavigation } from '@/lib/push';
import { colors, fonts } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    ...Ionicons.font,
  });

  useEffect(() => {
    if (loaded || failed) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, failed]);

  // A font that fails to load falls back to the system font rather than blocking the app.
  if (!loaded && !failed) return null;

  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <CurrencyProvider>
            <StatusBar style="dark" />
            <RootStack />
          </CurrencyProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { t, lang, ready } = useI18n();
  const { user } = useAuth();
  usePushNavigation(ready);

  // Re-registering on a language change keeps notifications in the app's language.
  useEffect(() => {
    if (ready && user) syncPushToken(lang);
  }, [ready, user?.id, lang]);

  // Wait for the saved language so the first screen does not flash in English.
  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17, color: colors.foreground },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="pandit" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
      <Stack.Screen name="pandit-login" options={{ headerShown: false }} />
      <Stack.Screen name="pandit-edit" options={{ title: t('pandit.profile.editProfile') }} />
      <Stack.Screen name="pandit-password" options={{ title: t('pandit.profile.changePassword') }} />
      <Stack.Screen name="puja/[slug]" options={{ headerShown: false }} />
      <Stack.Screen name="book/[slug]" options={{ title: t('common.screens.book') }} />
      <Stack.Screen name="booking/[id]" options={{ title: t('common.screens.bookingDetails') }} />
      <Stack.Screen name="live/[id]" options={{ title: t('common.screens.liveDarshan') }} />
      <Stack.Screen name="profile-edit" options={{ title: t('common.screens.editProfile') }} />
      <Stack.Screen name="product/[slug]" options={{ headerShown: false }} />
      <Stack.Screen name="checkout/[slug]" options={{ title: t('common.screens.checkout') }} />
      <Stack.Screen name="orders/index" options={{ title: t('common.screens.myOrders') }} />
      <Stack.Screen name="orders/[id]" options={{ title: t('common.screens.orderDetails') }} />
      <Stack.Screen name="pujas" options={{ title: t('common.screens.pujas') }} />
      <Stack.Screen name="temples" options={{ title: t('common.screens.temples') }} />
      <Stack.Screen name="teerth" options={{ title: t('common.screens.teerth') }} />
      <Stack.Screen name="digital" options={{ title: t('common.screens.digital') }} />
      <Stack.Screen name="catalogue/[kind]" options={{ title: t('common.screens.pujas') }} />
      <Stack.Screen name="blog/index" options={{ title: t('common.screens.blog') }} />
      <Stack.Screen name="blog/[slug]" options={{ title: t('common.screens.article') }} />
      <Stack.Screen name="enquiry" options={{ title: t('common.screens.enquiry') }} />
      <Stack.Screen name="contact" options={{ title: t('common.screens.contact') }} />
      <Stack.Screen name="become-pujari" options={{ title: t('common.screens.becomePujari') }} />
    </Stack>
  );
}
