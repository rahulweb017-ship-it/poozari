import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { Lang } from '@/i18n';
import { api } from './api';

/** Android also needs Firebase set up, which hasn't been done yet. */
const PUSH_SUPPORTED = Platform.OS === 'ios';

// iOS hides notifications while the app is open unless told otherwise.
if (PUSH_SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** What this phone registered, so sign-out can remove it. */
let registeredToken: string | null = null;

async function register(lang: Lang) {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api.registerDevice({ token, platform: 'ios', lang });
  registeredToken = token;
}

/** Keep the server up to date. Never prompts, so it's safe on every launch. */
export async function syncPushToken(lang: Lang) {
  if (!PUSH_SUPPORTED) return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') await register(lang);
  } catch {
    // Push is an extra: the app works the same without it.
  }
}

/** Show the system prompt, once a moment has come where alerts are clearly useful. */
export async function askForPush(lang: Lang) {
  if (!PUSH_SUPPORTED) return;
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status === 'granted') await register(lang);
  } catch {
    // As above.
  }
}

/** Must run before the session is cleared. Gives up quickly, so sign-out works offline. */
export async function unregisterPush() {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  await Promise.race([
    api.unregisterDevice(token).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
}

/** Opens the screen a notification points at, including one that launched the app. */
export function usePushNavigation(navigatorReady: boolean) {
  useEffect(() => {
    if (!PUSH_SUPPORTED || !navigatorReady) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      // Only paths inside the app, so a notification can't open anything else.
      if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
        router.push(url as never);
      }
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [navigatorReady]);
}
