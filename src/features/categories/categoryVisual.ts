import Ionicons from '@expo/vector-icons/Ionicons';

import type { IconName } from '@/components/ui';
import { CATEGORY_COLOR_TOKENS, type CategoryColorToken } from '@/theme';

/** Shown if a stored icon is not in the installed Ionicons (should never happen; D-59). */
export const FALLBACK_CATEGORY_ICON: IconName = 'pricetag-outline';
/** Shown if a stored colour is not a category colour token (should never happen; D-59). */
export const FALLBACK_CATEGORY_COLOR: CategoryColorToken = 'cat.slate';

function isIconName(value: string): value is IconName {
  return Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value);
}

function isCategoryColor(value: string): value is CategoryColorToken {
  return (CATEGORY_COLOR_TOKENS as readonly string[]).includes(value);
}

/**
 * The stored icon and colour of a category as typed UI values. The database stores text, so a
 * value the UI does not know falls back to a neutral icon or colour instead of crashing; the
 * name always stays next to it, so the category is still recognisable (D-38).
 */
export function toCategoryVisual(category: { icon: string; color: string }): {
  icon: IconName;
  color: CategoryColorToken;
} {
  return {
    icon: isIconName(category.icon) ? category.icon : FALLBACK_CATEGORY_ICON,
    color: isCategoryColor(category.color) ? category.color : FALLBACK_CATEGORY_COLOR,
  };
}
