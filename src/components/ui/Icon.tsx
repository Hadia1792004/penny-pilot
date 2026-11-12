import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type IconProps = {
  name: IconName;
  size: number;
  color: string;
  /**
   * Spoken description. Without one the icon is decorative: it is hidden from TalkBack so the
   * icon-font glyph is never read out (accessibility checklist, §6).
   */
  accessibilityLabel?: string;
};

/** Ionicons icon (§2.5) that is decorative unless it is given a label. */
export function Icon({ name, size, color, accessibilityLabel }: IconProps) {
  const decorative = accessibilityLabel === undefined;
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      accessible={!decorative}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
    />
  );
}
