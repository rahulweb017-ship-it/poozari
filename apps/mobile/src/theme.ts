import { Platform } from 'react-native';

/** Brand palette, matched to the website's CSS variables (apps/web globals.css). */
export const colors = {
  background: '#FAF7F2',
  card: '#FFFFFF',
  foreground: '#2E2014',
  inkSoft: '#5B4A3E',
  muted: '#8A7A6E',
  placeholder: '#B9AA9C',
  border: '#EDE5DB',
  line: '#F4EEE7',
  accent: '#DB5B0B',
  accentDark: '#B4470A',
  accentSoft: '#FDF0E6',
  gold: '#F5A30F',
  goldSoft: '#FEF6E4',
  success: '#15803D',
  successSoft: '#E8F6EE',
  danger: '#DC2626',
  dangerSoft: '#FDECEC',
  warning: '#B45309',
  warningSoft: '#FEF3E2',
  info: '#4F46E5',
  infoSoft: '#EEF0FF',
  live: '#E11D48',
  overlay: 'rgba(24, 14, 6, 0.55)',
};

export const gradients = {
  brand: ['#F5A30F', '#E8650C', '#C9480A'] as const,
  brandSoft: ['#FFF4E6', '#FDEBDC'] as const,
  scrim: ['rgba(20,10,4,0)', 'rgba(20,10,4,0.78)'] as const,
  dark: ['#2E2014', '#4A2B14'] as const,
};

/**
 * Android ignores fontWeight for custom fonts, so every weight is its own
 * family. Always pick a family here instead of setting fontWeight.
 */
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  display: 'CormorantGaramond_700Bold',
  displaySemi: 'CormorantGaramond_600SemiBold',
};

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 28, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const shadow = {
  card: Platform.select({
    android: { elevation: 3, shadowColor: '#6B4423' },
    default: {
      shadowColor: '#6B4423',
      shadowOpacity: 0.08,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
  })!,
  raised: Platform.select({
    android: { elevation: 8, shadowColor: '#6B4423' },
    default: {
      shadowColor: '#6B4423',
      shadowOpacity: 0.14,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
    },
  })!,
};

export const type = {
  display: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.foreground },
  h1: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.foreground },
  h2: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.foreground },
  h3: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.foreground },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.foreground },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.muted },
  label: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: colors.muted,
  },
  price: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 21, color: colors.accent },
};
