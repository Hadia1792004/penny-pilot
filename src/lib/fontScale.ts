/**
 * Layout at large Android font sizes (NFR-11, D-124). Pure functions of the phone's font scale
 * (`useWindowDimensions().fontScale`: 1 at the default size, about 2 at the largest).
 */

/**
 * The five tab labels stop growing at 1.5× (D-124): at the largest size "Transactions" is wider
 * than its tab. Every other text scales fully; the icons and TalkBack names are unchanged.
 */
export const TAB_LABEL_MAX_FONT_SCALE = 1.5;

/** Vertical room around the tab icon and label: the 49 dp default minus its 24 + 18 content. */
const TAB_BAR_PADDING = 7;

/** The scale the tab labels are drawn at: the phone's, capped at `TAB_LABEL_MAX_FONT_SCALE`. */
export function tabLabelScale(fontScale: number): number {
  return Math.min(Math.max(fontScale, 1), TAB_LABEL_MAX_FONT_SCALE);
}

/**
 * The tab bar's height above the bottom inset: the icon, the label at its scale and the padding,
 * never less than the 49 dp default. The navigator's own height is fixed, so a larger label
 * would otherwise be cut off at the bottom.
 */
export function tabBarContentHeight(
  fontScale: number,
  iconSize: number,
  labelLineHeight: number,
): number {
  const content = iconSize + labelLineHeight * tabLabelScale(fontScale) + TAB_BAR_PADDING;
  return Math.max(49, Math.ceil(content));
}

/**
 * Columns of the category grid in Add Transaction: 4 at the default size, fewer as the text grows,
 * so a name such as "Bills & Utilities" has room to wrap instead of being cut off.
 */
export function categoryGridColumns(fontScale: number): number {
  if (fontScale <= 1.15) return 4;
  if (fontScale <= 1.5) return 3;
  return 2;
}

/**
 * From this font scale a list row's value moves under its label (D-124): side by side, a long
 * value such as an email or "Synced 20 Nov 2026, 10:42" squeezed the label into a narrow column.
 */
export const LIST_ROW_STACK_FONT_SCALE = 1.3;

/** Whether a list row shows its value under the label instead of beside it. */
export function listRowStacksValue(fontScale: number): boolean {
  return fontScale >= LIST_ROW_STACK_FONT_SCALE;
}
