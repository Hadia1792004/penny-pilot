import { TurboModuleRegistry } from 'react-native';

/**
 * Google's account picker on Android (FR-AUTH-02, D-130). It only returns Google's ID token; the
 * sign-in itself is Firebase's (`authService`). The native module exists only in a development or
 * release build, never in Expo Go, so the package is loaded only when its native part is there:
 * without it, or without a Web client ID in `.env`, Google sign-in is simply not offered.
 * No token, email or error text is ever logged or returned to the screen.
 */

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

/** The native module's name in the build (`TurboModuleRegistry`). */
const NATIVE_MODULE = 'RNGoogleSignin';

/** The placeholder in `.env.example`: an unedited copy counts as "not configured". */
export const GOOGLE_CLIENT_ID_PLACEHOLDER = 'your-web-client-id.apps.googleusercontent.com';

// An OAuth client ID of Google Cloud: digits, a dash, letters and digits, then this domain.
const CLIENT_ID_PATTERN = /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

/**
 * The Web client ID of the Firebase project (Authentication → Sign-in method → Google). It is
 * public by design, like the Firebase settings. Written out in full: Expo replaces exactly this
 * expression with the value from `.env` when the app is bundled.
 */
export function googleWebClientId(
  value: string | undefined = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === GOOGLE_CLIENT_ID_PLACEHOLDER) return null;
  return CLIENT_ID_PATTERN.test(trimmed) ? trimmed : null;
}

/** The package, or `null` when this build has no native Google Sign-In (Expo Go, tests). */
function loadGoogleSignInModule(): GoogleSignInModule | null {
  if (!TurboModuleRegistry.get(NATIVE_MODULE)) return null;
  try {
    // Loaded here, not imported: importing it in Expo Go throws, as the native part is missing.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  } catch {
    return null;
  }
}

export type GoogleTokenResult =
  | { status: 'success'; idToken: string }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: 'NO_PLAY_SERVICES' | 'UNKNOWN' };

/** What the auth service needs from Google; replaced by a fake in tests. */
export type GoogleSignInApi = {
  /** Shows Google's account picker and returns the chosen account's ID token. */
  getIdToken(): Promise<GoogleTokenResult>;
  /** Forgets the chosen account on this phone, so the picker shows next time; never throws. */
  signOut(): Promise<void>;
};

/** Google sign-in on the native module, or `null` when it cannot be offered in this build. */
export function createGoogleSignIn(
  load: () => GoogleSignInModule | null = loadGoogleSignInModule,
  clientId: string | null = googleWebClientId(),
): GoogleSignInApi | null {
  if (!clientId) return null;
  const google = load();
  if (!google) return null;
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google;
  let configured = false;
  const configure = () => {
    if (configured) return;
    GoogleSignin.configure({ webClientId: clientId });
    configured = true;
  };

  return {
    async getIdToken() {
      try {
        configure();
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const response = await GoogleSignin.signIn();
        if (!isSuccessResponse(response)) return { status: 'cancelled' };
        const { idToken } = response.data;
        return idToken ? { status: 'success', idToken } : { status: 'failed', reason: 'UNKNOWN' };
      } catch (error) {
        if (isErrorWithCode(error)) {
          if (error.code === statusCodes.SIGN_IN_CANCELLED) return { status: 'cancelled' };
          // A second tap while the picker is already open: the first one carries on.
          if (error.code === statusCodes.IN_PROGRESS) return { status: 'cancelled' };
          if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
            return { status: 'failed', reason: 'NO_PLAY_SERVICES' };
          }
        }
        return { status: 'failed', reason: 'UNKNOWN' };
      }
    },
    async signOut() {
      try {
        configure();
        await GoogleSignin.signOut();
      } catch {
        // Nothing to forget, or no Play services: the Firebase sign-out has already happened.
      }
    },
  };
}

let appGoogle: { api: GoogleSignInApi | null } | null = null;

/** The app's Google sign-in, created once on first use; `null` when it cannot be offered. */
export function getGoogleSignIn(): GoogleSignInApi | null {
  appGoogle ??= { api: createGoogleSignIn() };
  return appGoogle.api;
}
