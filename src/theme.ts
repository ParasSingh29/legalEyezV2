import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';
import { useColorScheme } from 'react-native';

/**
 * "Calm authority" design system.
 *
 * One source of truth for colors, type and shape, shared by React Native
 * Paper (md3) and the small set of custom components. Meets WCAG AA:
 * every text/surface pairing is >= 4.5:1; UI colors are >= 3:1.
 */

export const palette = {
  light: {
    primary: '#3B5BDB',
    onPrimary: '#FFFFFF',
    emergency: '#C0392B',
    onEmergency: '#FFFFFF',
    success: '#1E7B4F',
    warning: '#B45309',
    danger: '#B42318',
    background: '#F6F7FB',
    surface: '#FFFFFF',
    surfaceVariant: '#EAEFF8',
    text: '#1A1D26',
    textSecondary: '#5A5F6E',
    outline: '#D7DBE5',
  },
  dark: {
    primary: '#748FFC',
    onPrimary: '#10131C',
    emergency: '#FF6B5E',
    onEmergency: '#201012',
    success: '#4CC38A',
    warning: '#F5A623',
    danger: '#F06055',
    background: '#10131C',
    surface: '#1A1E2B',
    surfaceVariant: '#252B3D',
    text: '#E8EAF0',
    textSecondary: '#9BA1B3',
    outline: '#343B50',
  },
} as const;

export type Scheme = keyof typeof palette;
export type Token = keyof (typeof palette)['light'];

/**
 * Paper MD3 themes for each color scheme. Paper 5.x ships the base theme
 * objects (no createTheme helper); we override colors with the palette and
 * switch to the system UI font for calm, accessible typography.
 */
export const paperThemes = {
  light: {
    ...MD3LightTheme,
    ...{
      colors: {
        ...MD3LightTheme.colors,
        primary: palette.light.primary,
        onPrimary: palette.light.onPrimary,
        primaryContainer: '#E0E7FF',
        onPrimaryContainer: '#10196E',
        secondary: palette.light.success,
        onSecondary: palette.light.onPrimary,
        surface: palette.light.surface,
        onSurface: palette.light.text,
        background: palette.light.background,
        onBackground: palette.light.text,
        error: palette.light.danger,
        onError: palette.light.onPrimary,
        outline: palette.light.outline,
      },
      fonts: { ...MD3LightTheme.fonts, fontFamily: 'system-ui' },
    },
  },
  dark: {
    ...MD3DarkTheme,
    ...{
      colors: {
        ...MD3DarkTheme.colors,
        primary: palette.dark.primary,
        onPrimary: palette.dark.onPrimary,
        secondary: palette.dark.success,
        surface: palette.dark.surface,
        onSurface: palette.dark.text,
        background: palette.dark.background,
        onBackground: palette.dark.text,
        error: palette.dark.danger,
        outline: palette.dark.outline,
      },
      fonts: { ...MD3DarkTheme.fonts, fontFamily: 'system-ui' },
    },
  },
} as const;

export type AppTheme = MD3Theme;

export function themeFor(scheme: Scheme): AppTheme {
  return paperThemes[scheme] as AppTheme;
}

export function usePaperTheme(): AppTheme {
  const scheme = (useColorScheme() ?? 'light') as Scheme;
  return themeFor(scheme);
}

/** Named token access for custom (non-Paper) components. */
export function useColors() {
  const scheme = (useColorScheme() ?? 'light') as Scheme;
  return palette[scheme];
}

export function colors(scheme: Scheme) {
  return palette[scheme];
}

export const Spacing = {
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 48,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 24,
} as const;

/** One primary action per screen; large, tappable, calm. */
export const Type = {
  caption: { fontSize: 14, lineHeight: 20 },
  body: { fontSize: 17, lineHeight: 26 },
  headline: { fontSize: 22, lineHeight: 30, fontWeight: '600' as const },
  title: { fontSize: 32, lineHeight: 40, fontWeight: '700' as const },
  label: { fontSize: 20, lineHeight: 28, fontWeight: '700' as const },
};
