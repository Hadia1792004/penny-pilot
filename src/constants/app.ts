import Constants from 'expo-constants';

export const APP_NAME = 'Penny-Pilot';
export const APP_TAGLINE = 'Every rupee, accounted for.';
export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';

/**
 * Where account data goes (D-124), the same words on About and both account screens. Sign-in
 * details and the synced records are named separately: the Firestore location (D-125) is not where
 * Firebase Authentication keeps accounts.
 */
export const CLOUD_DATA_TEXT =
  'Your email and password are handled by Firebase Authentication (Google). After you verify your email, your categories, transactions and budgets are also stored in Cloud Firestore, in the nam5 multi-region (United States — Central).';
