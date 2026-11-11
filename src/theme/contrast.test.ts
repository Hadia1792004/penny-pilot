import {
  CATEGORY_COLOR_TOKENS,
  darkCategoryColors,
  darkColors,
  lightCategoryColors,
  lightColors,
  type CategoryColors,
  type ColorName,
  type ColorTokens,
} from './colors';

/**
 * Text contrast requirements from docs/UI_UX_AND_BRANDING.md §2.1 (WCAG 2.1, ≥ 4.5 : 1).
 * Guards the measured Phase 0 ratios against later token changes.
 */
const MIN_TEXT_CONTRAST = 4.5;

const TEXT_COLORS: ColorName[] = [
  'primary',
  'textPrimary',
  'textSecondary',
  'textMuted',
  'income',
  'expense',
  'warning',
  'error',
  'info',
];
const TEXT_BACKGROUNDS: ColorName[] = ['background', 'surface', 'surfaceAlt'];

/** WCAG 2.1 relative luminance of a `#RRGGBB` colour. */
function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

describe('contrastRatio', () => {
  it('gives the WCAG extremes for black and white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1);
  });
});

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as [string, ColorTokens][])('%s theme contrast', (_name, palette) => {
  const pairs = TEXT_COLORS.flatMap((text) => TEXT_BACKGROUNDS.map((bg) => [text, bg] as const));

  it.each(pairs)('%s on %s is at least 4.5 : 1', (text, bg) => {
    expect(contrastRatio(palette[text], palette[bg])).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it('onPrimary on error (destructive button label, D-48) is at least 4.5 : 1', () => {
    expect(contrastRatio(palette.onPrimary, palette.error)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it('toast text (background on textPrimary) is at least 4.5 : 1', () => {
    expect(contrastRatio(palette.background, palette.textPrimary)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it('onPrimary on primary is at least 4.5 : 1', () => {
    expect(contrastRatio(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });
});

describe('measured ratios recorded in §2.1', () => {
  it.each([
    ['light primary on surfaceAlt', lightColors.primary, lightColors.surfaceAlt, 4.57],
    ['dark textMuted on surfaceAlt', darkColors.textMuted, darkColors.surfaceAlt, 5.04],
    ['light onPrimary on primary', lightColors.onPrimary, lightColors.primary, 5.13],
    ['dark onPrimary on primary', darkColors.onPrimary, darkColors.primary, 7.46],
    ['white on light error', '#FFFFFF', lightColors.error, 6.47],
  ])('%s = %d : 1', (_label, foreground, background, documented) => {
    expect(contrastRatio(foreground, background)).toBeCloseTo(documented, 2);
  });
});

/** NFR-10: icons ≥ 3 : 1. Category colours are icon and tile colours, never text (D-38). */
const MIN_ICON_CONTRAST = 3;

describe.each([
  ['light', lightColors, lightCategoryColors],
  ['dark', darkColors, darkCategoryColors],
] as [string, ColorTokens, CategoryColors][])(
  '%s category colours',
  (_name, palette, categoryColors) => {
    it.each(CATEGORY_COLOR_TOKENS)('%s on surface is at least 3 : 1', (token) => {
      expect(contrastRatio(categoryColors[token], palette.surface)).toBeGreaterThanOrEqual(
        MIN_ICON_CONTRAST,
      );
    });
  },
);
