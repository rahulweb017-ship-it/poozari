import { Platform } from 'react-native';

/**
 * Apple requires in-app purchase for one-to-many live sessions, so the iOS app
 * doesn't sell Live Darshan: it shows only sessions the viewer already has a
 * ticket for, with no prices, buy prompts or pointers to buying elsewhere.
 */
export const canBuyLiveInApp = Platform.OS !== 'ios';
