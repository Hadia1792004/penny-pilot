// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  // Turns off stylistic rules that conflict with Prettier; formatting is Prettier's job.
  prettierConfig,
  {
    ignores: ['dist/*', 'coverage/*', '.expo/*', 'expo-env.d.ts'],
  },
  // Profile isolation (D-122): only ProfileDatabaseProvider may reach the device database or set
  // the profile's database; everything else uses useDb() or useDeviceSettings().
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/providers/DatabaseProvider.tsx', 'src/providers/ProfileDatabaseProvider.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['@/providers/DatabaseProvider', './DatabaseProvider'].map((name) => ({
            name,
            importNames: ['useDeviceDatabase', 'ProfileDatabaseContextProvider'],
            message:
              'The device database is for ProfileDatabaseProvider only (D-122). Use useDb() or useDeviceSettings().',
          })),
        },
      ],
    },
  },
  // Its own test opens the device database directly.
  {
    files: ['src/providers/DatabaseProvider.test.tsx'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
