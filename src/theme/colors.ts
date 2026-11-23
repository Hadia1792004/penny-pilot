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
  primary: '#101A3A',
  primaryPressed: '#0A1230',
  onPrimary: '#FFFFFF',
  primarySoft: '#E8EAF2',
  accent: '#FFC247',
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F3F4F7',
  border: '#E3E6EE',
  textPrimary: '#101A3A',
  textSecondary: '#5B6480',
  textMuted: '#5B6480',
  income: '#087A57',
  expense: '#D12F4E',
  warning: '#A6510A',
  error: '#D12F4E',
  info: '#3E5BD8',
  overlay: 'rgba(16,26,58,0.45)',
};

export const darkColors: ColorTokens = {
  primary: '#FFC247',
  primaryPressed: '#E6A92E',
  onPrimary: '#101A3A',
  primarySoft: '#373745',
  accent: '#FFC247',
  background: '#0A1230',
  surface: '#141F45',
  surfaceAlt: '#1C2852',
  border: '#2A3766',
  textPrimary: '#EEF1F8',
  textSecondary: '#9AA3C0',
  textMuted: '#9AA3C0',
  income: '#2ED3A0',
  expense: '#FF5470',
  warning: '#FFC247',
  error: '#FF5470',
  info: '#6C8CFF',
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
