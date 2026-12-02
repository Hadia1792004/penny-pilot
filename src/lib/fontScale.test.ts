import {
  categoryGridColumns,
  listRowStacksValue,
  TAB_LABEL_MAX_FONT_SCALE,
  tabBarContentHeight,
  tabLabelScale,
} from './fontScale';

/** Layout at large font sizes (NFR-11, D-124). */

describe('tabLabelScale', () => {
  it.each([
    [1, 1],
    [1.3, 1.3],
    [1.5, 1.5],
    [2, TAB_LABEL_MAX_FONT_SCALE],
    [0.85, 1],
  ])('font scale %p draws the tab labels at %p', (fontScale, expected) => {
    expect(tabLabelScale(fontScale)).toBe(expected);
  });
});

describe('tabBarContentHeight', () => {
  it('keeps the 49 dp default at the default size', () => {
    expect(tabBarContentHeight(1, 24, 18)).toBe(49);
    expect(tabBarContentHeight(0.85, 24, 18)).toBe(49);
  });

  it('grows with the label, up to the label cap', () => {
    expect(tabBarContentHeight(1.3, 24, 18)).toBe(55); // 24 + 23.4 + 7, rounded up
    expect(tabBarContentHeight(1.5, 24, 18)).toBe(58);
    // Beyond the cap the label stops growing, so the bar does too.
    expect(tabBarContentHeight(2, 24, 18)).toBe(58);
  });
});

describe('categoryGridColumns', () => {
  it.each([
    [0.85, 4],
    [1, 4],
    [1.15, 4],
    [1.16, 3],
    [1.5, 3],
    [1.51, 2],
    [2, 2],
  ])('font scale %p gives %p columns', (fontScale, expected) => {
    expect(categoryGridColumns(fontScale)).toBe(expected);
  });
});

describe('listRowStacksValue', () => {
  it.each([
    [1, false],
    [1.29, false],
    [1.3, true],
    [2, true],
  ])('font scale %p stacks the value: %p', (fontScale, expected) => {
    expect(listRowStacksValue(fontScale)).toBe(expected);
  });
});
