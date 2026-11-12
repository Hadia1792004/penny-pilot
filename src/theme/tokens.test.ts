import { fontAssets } from './fonts';
import {
  duration,
  elevation,
  fontFamily,
  iconSize,
  MIN_TOUCH_TARGET,
  opacity,
  radius,
  size,
  spacing,
  tabularNums,
  typography,
} from './tokens';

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
    // Button label, §3.1.
    ['button', 15, 22, fontFamily.semiBold],
  ] as const)('%s is %d/%d sp in %s', (variant, fontSize, lineHeight, family) => {
    expect(typography[variant]).toMatchObject({ fontSize, lineHeight, fontFamily: family });
  });

  it('never sets fontWeight, so Android does not synthesise bold on top of Inter', () => {
    for (const token of Object.values(typography)) {
      expect(token).not.toHaveProperty('fontWeight');
    }
  });

  it('uses tabular digits for amounts', () => {
    expect(tabularNums).toEqual({ fontVariant: ['tabular-nums'] });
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

describe('layout tokens', () => {
  it('matches the spacing scale (§2.3)', () => {
    expect(spacing).toEqual({ xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 });
  });

  it('matches the radius scale (§2.4)', () => {
    expect(radius).toEqual({ sm: 8, md: 12, lg: 16, xl: 24, full: 999 });
  });

  it('matches the icon sizes (§2.5, §3.5)', () => {
    expect(iconSize).toEqual({ inline: 16, tile: 20, nav: 24, emptyState: 64 });
  });

  it('matches the documented component sizes', () => {
    expect(MIN_TOUCH_TARGET).toBe(48);
    expect(size).toEqual({
      listRowMinHeight: 64,
      buttonHeight: 48,
      inputHeight: 52,
      fab: 56,
      categoryTile: 40,
      progressBar: 8,
      focusBorder: 2,
    });
    expect(size.buttonHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it('matches the elevation, opacity and motion rules (§2.4, §2.5, §2.6, §3.1, §3.5)', () => {
    expect(elevation).toEqual({ fab: 6, sheet: 12 });
    expect(opacity).toEqual({ pressed: 0.85, disabled: 0.4, categoryTint: 0.15 });
    expect(duration.progressFillMs).toBeLessThanOrEqual(300);
    expect(duration.toastMs).toBe(3000);
  });
});
