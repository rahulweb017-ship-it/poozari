import * as NativeSecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Small key-value store. expo-secure-store has no web build, so the browser preview uses localStorage. */
export const storage =
  Platform.OS === 'web'
    ? {
        getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        setItemAsync: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        deleteItemAsync: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : {
        getItemAsync: (k: string) => NativeSecureStore.getItemAsync(k),
        setItemAsync: (k: string, v: string) => NativeSecureStore.setItemAsync(k, v),
        deleteItemAsync: (k: string) => NativeSecureStore.deleteItemAsync(k),
      };
