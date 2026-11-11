/**
 * Semantic colour tokens for the light and dark themes.
 * Values come from docs/UI_UX_AND_BRANDING.md §2.1 — change them there first.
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
