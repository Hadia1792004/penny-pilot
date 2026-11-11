import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';

import { fontFamily } from './tokens';

/**
 * Font files for `useFonts`, keyed by the family names used in typography.
 * Only the four weights in §2.2 are imported, so the other Inter files are not bundled.
 */
export const fontAssets = {
  [fontFamily.regular]: Inter_400Regular,
  [fontFamily.medium]: Inter_500Medium,
  [fontFamily.semiBold]: Inter_600SemiBold,
  [fontFamily.bold]: Inter_700Bold,
};
