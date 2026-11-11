/**
 * Layout and typography tokens (docs/UI_UX_AND_BRANDING.md §2.2–§2.5).
 * Screens and components use these instead of raw numbers.
 */
import type { TextStyle } from 'react-native';

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const iconSize = {
  inline: 16,
  tile: 20,
  nav: 24,
  emptyState: 64,
} as const;

/** Minimum touch target (accessibility checklist, §6). */
export const MIN_TOUCH_TARGET = 48;

/**
 * Inter font families, one per weight (§2.2), loaded by the root layout (see fonts.ts).
 * Android cannot pick a weight inside a custom font family, so each weight is its own family
 * and typography sets `fontFamily` instead of `fontWeight`.
 */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

type TypographyToken = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontFamily' | 'fontVariant'>;

/** Equal-width digits so amounts line up in columns (§2.2). */
const TABULAR_NUMS: TextStyle['fontVariant'] = ['tabular-nums'];

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontFamily: fontFamily.bold, fontVariant: TABULAR_NUMS },
  h1: { fontSize: 24, lineHeight: 32, fontFamily: fontFamily.semiBold },
  h2: { fontSize: 20, lineHeight: 28, fontFamily: fontFamily.semiBold },
  title: { fontSize: 17, lineHeight: 24, fontFamily: fontFamily.semiBold },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.regular },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.medium },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.medium },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.regular },
  amountInput: {
    fontSize: 40,
    lineHeight: 48,
    fontFamily: fontFamily.bold,
    fontVariant: TABULAR_NUMS,
  },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;
