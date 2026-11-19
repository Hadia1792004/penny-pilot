/**
 * Firebase settings (D-108, F2). The four values of the project's Web app are read from
 * `EXPO_PUBLIC_*` variables in a Git-ignored `.env`. They identify the project and are public by
 * design — they end up in the app — so access is protected by Firebase's own rules, not by hiding
 * them. A service-account key is different: it gives full access to every user's data, so
 * anything that looks like one is refused here even if someone puts it in `.env` by mistake.
 * No value is ever returned in a refusal or logged.
 */

export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};

export type FirebaseConfigProblem = 'MISSING' | 'INVALID' | 'SECRET_KEY';

export type FirebaseConfigResult =
  { ok: true; config: FirebaseConfig } | { ok: false; problem: FirebaseConfigProblem };

type FirebaseEnv = { [Name in keyof FirebaseConfig]?: string };

/** The placeholders in `.env.example`: an unedited copy counts as "not configured". */
export const PLACEHOLDERS: Readonly<FirebaseConfig> = {
  apiKey: 'your-web-api-key',
  authDomain: 'your-project-id.firebaseapp.com',
  projectId: 'your-project-id',
  appId: 'your-web-app-id',
};

/**
 * The raw values. `process.env.EXPO_PUBLIC_…` must be written out in full: Expo replaces exactly
 * these expressions with the values from `.env` when the app is bundled.
 */
export function firebaseEnv(): FirebaseEnv {
  return {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

/** Signs of a service-account key (or a part of one) pasted into a setting. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /private_key/i,
  /service_account/i,
  /gserviceaccount\.com/i,
];

/** The shape of each value; a value of another shape is a copying mistake, not a secret. */
const FORMATS: Readonly<Record<keyof FirebaseConfig, RegExp>> = {
  // A browser API key: letters, digits, `_` and `-` only (today `AIza` + 35 characters).
  apiKey: /^[A-Za-z0-9_-]{20,200}$/,
  // A host name only — no `https://`, no path.
  authDomain: /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i,
  // Firebase project ids: 6 to 30 lower-case letters, digits and hyphens, starting with a letter.
  projectId: /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/,
  // The id of a **Web** app, e.g. `1:1234567890:web:0123456789abcdef`.
  appId: /^\d+:\d+:web:[0-9a-f]+$/,
};

const NAMES: readonly (keyof FirebaseConfig)[] = ['apiKey', 'authDomain', 'projectId', 'appId'];

/** Checks the values without ever returning or showing one in a refusal. */
export function readFirebaseConfig(env: FirebaseEnv): FirebaseConfigResult {
  const config: FirebaseConfig = {
    apiKey: env.apiKey?.trim() ?? '',
    authDomain: env.authDomain?.trim().toLowerCase() ?? '',
    projectId: env.projectId?.trim() ?? '',
    appId: env.appId?.trim() ?? '',
  };
  // A secret is refused even when other settings are missing, so it is never used by mistake.
  if (NAMES.some((name) => SECRET_PATTERNS.some((pattern) => pattern.test(config[name])))) {
    return { ok: false, problem: 'SECRET_KEY' };
  }
  if (NAMES.some((name) => !config[name] || config[name] === PLACEHOLDERS[name])) {
    return { ok: false, problem: 'MISSING' };
  }
  if (NAMES.some((name) => !FORMATS[name].test(config[name]))) {
    return { ok: false, problem: 'INVALID' };
  }
  return { ok: true, config };
}
