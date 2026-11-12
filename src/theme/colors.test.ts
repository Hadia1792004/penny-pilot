import {
  CATEGORY_COLOR_TOKENS,
  categoryColorLabel,
  darkCategoryColors,
  darkColors,
  lightCategoryColors,
  lightColors,
  withOpacity,
} from './colors';

const COLOR_PATTERN = /^(#[0-9A-F]{6}|rgba\(\d+,\d+,\d+,(0|1|0?\.\d+)\))$/;

describe('colour tokens', () => {
  it('defines the same tokens for light and dark themes', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ])('uses valid colour values in the %s theme', (_name, palette) => {
    for (const value of Object.values(palette)) {
      expect(value).toMatch(COLOR_PATTERN);
    }
  });

  it('matches the brand primary from the UI/UX specification', () => {
    expect(lightColors.primary).toBe('#0E7C66');
    expect(darkColors.primary).toBe('#2BB596');
  });
});

describe('category colour tokens', () => {
  // docs/UI_UX_AND_BRANDING.md §3.4, in palette order: token, light, dark.
  const PALETTE = [
    ['cat.orange', '#EA580C', '#FB923C'],
    ['cat.blue', '#2563EB', '#60A5FA'],
    ['cat.pink', '#DB2777', '#F472B6'],
    ['cat.indigo', '#4F46E5', '#818CF8'],
    ['cat.amber', '#D97706', '#FBBF24'],
    ['cat.red', '#DC2626', '#F87171'],
    ['cat.purple', '#9333EA', '#C084FC'],
    ['cat.teal', '#0D9488', '#2DD4BF'],
    ['cat.green', '#16A34A', '#4ADE80'],
    ['cat.cyan', '#0891B2', '#22D3EE'],
    ['cat.lime', '#65A30D', '#A3E635'],
    ['cat.slate', '#475569', '#94A3B8'],
  ] as const;

  it('lists the 12 palette tokens in specification order', () => {
    expect(CATEGORY_COLOR_TOKENS).toEqual(PALETTE.map(([token]) => token));
  });

  it.each(PALETTE)('%s is %s in light and %s in dark', (token, light, dark) => {
    expect(lightCategoryColors[token]).toBe(light);
    expect(darkCategoryColors[token]).toBe(dark);
  });

  it('defines exactly the palette tokens in both themes', () => {
    expect(Object.keys(lightCategoryColors)).toEqual([...CATEGORY_COLOR_TOKENS]);
    expect(Object.keys(darkCategoryColors)).toEqual([...CATEGORY_COLOR_TOKENS]);
  });
});

describe('withOpacity', () => {
  it('adds an alpha channel: 15 % is 0x26 (§2.5)', () => {
    expect(withOpacity('#EA580C', 0.15)).toBe('#EA580C26');
    expect(withOpacity('#000000', 1)).toBe('#000000FF');
    expect(withOpacity('#000000', 0)).toBe('#00000000');
    expect(withOpacity('#000000', 2)).toBe('#000000FF');
  });
});

describe('categoryColorLabel', () => {
  it('names each palette colour', () => {
    expect(CATEGORY_COLOR_TOKENS.map(categoryColorLabel)).toEqual([
      'Orange',
      'Blue',
      'Pink',
      'Indigo',
      'Amber',
      'Red',
      'Purple',
      'Teal',
      'Green',
      'Cyan',
      'Lime',
      'Slate',
    ]);
  });
});
