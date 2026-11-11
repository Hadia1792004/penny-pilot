import { darkColors, lightColors } from './colors';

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
