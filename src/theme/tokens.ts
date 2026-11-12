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

/** Fixed component dimensions from §2.3–§3.3, in dp. */
export const size = {
  /** List rows (§2.3), including Settings rows (D-43). */
  listRowMinHeight: 64,
  /** Buttons (§3.1). */
  buttonHeight: 48,
  /** Text inputs (§3.2). */
  inputHeight: 52,
  /** Floating Add button (§3.1). */
  fab: 56,
  /** Category icon tile (§2.5). */
  categoryTile: 40,
  /** Progress bar (§3.3). */
  progressBar: 8,
  /** Focus and error border of inputs (§3.2); the resting border is 1 dp (§2.4). */
  focusBorder: 2,
} as const;

/** Android elevation (§2.4): only the floating Add button and bottom sheets are raised. */
export const elevation = {
  fab: 6,
  sheet: 12,
} as const;

export const opacity = {
  /** Pressed rows and secondary buttons (§2.6). */
  pressed: 0.85,
  /** Disabled controls (§3.1). */
  disabled: 0.4,
  /** Category tile background tint (§2.5). */
  categoryTint: 0.15,
} as const;

export const duration = {
  /** Progress bar fill on screen entry, at most 300 ms (§2.6). */
  progressFillMs: 300,
  /** Toast display time (§3.5). */
  toastMs: 3000,
} as const;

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

/** Add to any text style that shows an amount, e.g. list amounts in `title`. */
export const tabularNums: TextStyle = { fontVariant: TABULAR_NUMS };

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontFamily: fontFamily.bold, fontVariant: TABULAR_NUMS },
  h1: { fontSize: 24, lineHeight: 32, fontFamily: fontFamily.semiBold },
  h2: { fontSize: 20, lineHeight: 28, fontFamily: fontFamily.semiBold },
  title: { fontSize: 17, lineHeight: 24, fontFamily: fontFamily.semiBold },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.regular },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.medium },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.medium },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.regular },
  /** Button labels: 15 / 600 (§3.1). */
  button: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.semiBold },
  amountInput: {
    fontSize: 40,
    lineHeight: 48,
    fontFamily: fontFamily.bold,
    fontVariant: TABULAR_NUMS,
  },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;
