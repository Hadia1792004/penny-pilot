/**
 * Semantic and category colour tokens for the light and dark themes.
 * Values come from docs/UI_UX_AND_BRANDING.md §2.1 and §3.4 — change them there first.
 */
export type ColorTokens = {
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;
  accent: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  income: string;
  expense: string;
  warning: string;
  error: string;
  info: string;
  overlay: string;
};

export type ColorName = keyof ColorTokens;

export const lightColors: ColorTokens = {
  primary: '#0E7C66',
  primaryPressed: '#0A5E4E',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3F4EF',
  accent: '#F2A93B',
  background: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F2F5',
  border: '#E3E6EA',
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#5F6673',
  income: '#147A3A',
  expense: '#C8103A',
  warning: '#A6510A',
  error: '#B91C1C',
  info: '#2563EB',
  overlay: 'rgba(17,24,39,0.45)',
};

export const darkColors: ColorTokens = {
  primary: '#2BB596',
  primaryPressed: '#239A80',
  onPrimary: '#0B0F14',
  primarySoft: '#12352E',
  accent: '#F5B95A',
  background: '#0B0F14',
  surface: '#151B23',
  surfaceAlt: '#1E2630',
  border: '#2A3440',
  textPrimary: '#F3F4F6',
  textSecondary: '#A7B0BC',
  textMuted: '#8B95A3',
  income: '#34D399',
  expense: '#FB7185',
  warning: '#FBBF24',
  error: '#F87171',
  info: '#60A5FA',
  overlay: 'rgba(0,0,0,0.6)',
};

/**
 * Category colour token names (§3.4), in palette order. The database stores the token name, not
 * the hex value, so a category renders correctly in both themes. Category colours are for icons,
 * tiles and chart segments only — never text (D-38) — so they are not part of `ColorTokens`.
 */
export const CATEGORY_COLOR_TOKENS = [
  'cat.orange',
  'cat.blue',
  'cat.pink',
  'cat.indigo',
  'cat.amber',
  'cat.red',
  'cat.purple',
  'cat.teal',
  'cat.green',
  'cat.cyan',
  'cat.lime',
  'cat.slate',
] as const;

export type CategoryColorToken = (typeof CATEGORY_COLOR_TOKENS)[number];

export type CategoryColors = Record<CategoryColorToken, string>;

export const lightCategoryColors: CategoryColors = {
  'cat.orange': '#EA580C',
  'cat.blue': '#2563EB',
  'cat.pink': '#DB2777',
  'cat.indigo': '#4F46E5',
  'cat.amber': '#D97706',
  'cat.red': '#DC2626',
  'cat.purple': '#9333EA',
  'cat.teal': '#0D9488',
  'cat.green': '#16A34A',
  'cat.cyan': '#0891B2',
  'cat.lime': '#65A30D',
  'cat.slate': '#475569',
};

export const darkCategoryColors: CategoryColors = {
  'cat.orange': '#FB923C',
  'cat.blue': '#60A5FA',
  'cat.pink': '#F472B6',
  'cat.indigo': '#818CF8',
  'cat.amber': '#FBBF24',
  'cat.red': '#F87171',
  'cat.purple': '#C084FC',
  'cat.teal': '#2DD4BF',
  'cat.green': '#4ADE80',
  'cat.cyan': '#22D3EE',
  'cat.lime': '#A3E635',
  'cat.slate': '#94A3B8',
};

/** `#RRGGBB` plus an opacity (0–1) as `#RRGGBBAA`, e.g. the 15 % category tile tint (§2.5). */
export function withOpacity(hex: string, alpha: number): string {
  const channel = Math.round(Math.min(Math.max(alpha, 0), 1) * 255);
  return `${hex}${channel.toString(16).padStart(2, '0').toUpperCase()}`;
}

/** Spoken and visible name of a category colour, e.g. `cat.orange` → "Orange". */
export function categoryColorLabel(token: CategoryColorToken): string {
  const name = token.slice('cat.'.length);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
