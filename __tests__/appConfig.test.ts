/**
 * The Android backup and permission settings of D-126 stay as decided. They take effect only in a
 * development or release build (Expo Go uses its own manifest), so nothing else in the tests would
 * notice if they were removed. Device checks: TESTING_STRATEGY.md §7.21.
 */

// The project has no Node type definitions (and adds none), so the few Node APIs used here are
// declared locally and loaded through Jest.
declare const __dirname: string;
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('fs');
const { join } = jest.requireActual<{ join: (...parts: string[]) => string }>('path');

const ROOT = join(__dirname, '..');

type PluginEntry = string | [string, Record<string, unknown>];
type AppJson = {
  expo: {
    android?: { allowBackup?: boolean; blockedPermissions?: string[] };
    plugins?: PluginEntry[];
  };
};

const CONFIG = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')) as AppJson;

/** The rule files the SecureStore plugin points the manifest at (its default options). */
function secureStoreRules(name: string): string {
  return readFileSync(
    join(ROOT, 'node_modules', 'expo-secure-store', 'android', 'src', 'main', 'res', 'xml', name),
    'utf8',
  );
}

/** The `<include>`/`<exclude>` lines of a rule file or of one of its sections. */
function ruleLines(xml: string): string[] {
  return [...xml.matchAll(/<(?:include|exclude)\b[^>]*\/>/g)].map((match) => match[0]);
}

const SHARED_PREFS_ONLY = [
  '<include domain="sharedpref" path="."/>',
  '<exclude domain="sharedpref" path="SecureStore"/>',
];

describe('Android configuration (D-126)', () => {
  it('turns off Android cloud backup', () => {
    expect(CONFIG.expo.android?.allowBackup).toBe(false);
  });

  it('blocks the four default permissions the app does not use', () => {
    expect(CONFIG.expo.android?.blockedPermissions).toEqual([
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]);
  });

  it('keeps the SecureStore plugin with its default backup rules', () => {
    // A bare name means the default `configureAndroidBackup: true`; options would need a new row.
    expect(CONFIG.expo.plugins).toContain('expo-secure-store');
  });

  // Device transfer on Android 12+ ignores allowBackup and follows these rules (D-126 (2)): an
  // <include> limits the copy to what it names, so the SQLite files and the session stay behind.
  it('transfers only shared preferences, never SecureStore, on Android 12 and higher', () => {
    const xml = secureStoreRules('secure_store_data_extraction_rules.xml');
    const section = (name: string) =>
      xml.slice(xml.indexOf(`<${name}>`), xml.indexOf(`</${name}>`));

    expect(ruleLines(section('device-transfer'))).toEqual(SHARED_PREFS_ONLY);
    expect(ruleLines(section('cloud-backup'))).toEqual(SHARED_PREFS_ONLY);
  });

  it('backs up only shared preferences, never SecureStore, on Android 11 and lower', () => {
    expect(ruleLines(secureStoreRules('secure_store_backup_rules.xml'))).toEqual(SHARED_PREFS_ONLY);
  });
});

type BuildProfile = {
  distribution?: string;
  environment?: string;
  developmentClient?: boolean;
  android?: { buildType?: string };
};
type EasJson = { build: Record<string, BuildProfile> };

const EAS = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8')) as EasJson;

describe('EAS build profiles (D-130, D-135)', () => {
  it('builds a Google Play app bundle from its own production environment', () => {
    expect(EAS.build.production).toEqual({
      distribution: 'store',
      environment: 'production',
      android: { buildType: 'app-bundle' },
    });
  });

  it('keeps the preview APK for testing', () => {
    expect(EAS.build.preview).toEqual({
      distribution: 'internal',
      environment: 'preview',
      android: { buildType: 'apk' },
    });
  });
});
