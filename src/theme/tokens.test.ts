import { fontAssets } from './fonts';
import { fontFamily, typography } from './tokens';

describe('typography tokens', () => {
  // Size / line height (sp) and weight from docs/UI_UX_AND_BRANDING.md §2.2.
  it.each([
    ['display', 32, 40, fontFamily.bold],
    ['h1', 24, 32, fontFamily.semiBold],
    ['h2', 20, 28, fontFamily.semiBold],
    ['title', 17, 24, fontFamily.semiBold],
    ['body', 15, 22, fontFamily.regular],
    ['bodyStrong', 15, 22, fontFamily.medium],
    ['label', 13, 18, fontFamily.medium],
    ['caption', 12, 16, fontFamily.regular],
    ['amountInput', 40, 48, fontFamily.bold],
  ] as const)('%s is %d/%d sp in %s', (variant, fontSize, lineHeight, family) => {
    expect(typography[variant]).toMatchObject({ fontSize, lineHeight, fontFamily: family });
  });

  it('never sets fontWeight, so Android does not synthesise bold on top of Inter', () => {
    for (const token of Object.values(typography)) {
      expect(token).not.toHaveProperty('fontWeight');
    }
  });

  it('uses tabular digits for amounts', () => {
    expect(typography.display.fontVariant).toEqual(['tabular-nums']);
    expect(typography.amountInput.fontVariant).toEqual(['tabular-nums']);
  });
});

describe('fontAssets', () => {
  it('loads exactly the families used by the typography tokens', () => {
    const used = new Set(Object.values(typography).map((token) => token.fontFamily));

    expect(Object.keys(fontAssets).sort()).toEqual([...used].sort());
    expect(Object.keys(fontAssets).sort()).toEqual(Object.values(fontFamily).sort());
  });
});
