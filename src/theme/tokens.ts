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

type TypographyToken = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight'>;

// Uses the platform font until Inter is loaded in Phase 2.
export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  h1: { fontSize: 24, lineHeight: 32, fontWeight: '600' },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  title: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  amountInput: { fontSize: 40, lineHeight: 48, fontWeight: '700' },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;
