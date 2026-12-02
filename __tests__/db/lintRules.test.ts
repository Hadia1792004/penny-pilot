import { ESLint } from 'eslint';
import { join } from 'node:path';

/**
 * Profile isolation is also enforced by the lint rule in `eslint.config.js` (D-122): only
 * ProfileDatabaseProvider may reach the device database, so a screen, hook, export, reset or the
 * sync cannot query the device file's records.
 */

jest.setTimeout(60_000);

// The config is passed in: ESLint cannot import its config file itself inside Jest.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../eslint.config.js');
const eslint = new ESLint({
  cwd: join(__dirname, '..', '..'),
  overrideConfigFile: true,
  overrideConfig: config,
});

async function messagesFor(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath: join(__dirname, '..', '..', filePath) });
  return (result?.messages ?? []).filter((message) => message.ruleId === 'no-restricted-imports');
}

describe('device database lint rule (D-122)', () => {
  it.each([
    ['a hook', 'src/features/settings/hooks/useExample.ts'],
    ['a screen', 'app/(tabs)/example.tsx'],
    ['the sync provider', 'src/providers/SyncProvider.tsx'],
  ])('refuses the device database in %s', async (_case, filePath) => {
    const code =
      "import { useDeviceDatabase } from '@/providers/DatabaseProvider';\nuseDeviceDatabase();\n";
    expect(await messagesFor(code, filePath)).toHaveLength(1);
  });

  it('refuses setting the profile database outside ProfileDatabaseProvider', async () => {
    const code =
      "import { ProfileDatabaseContextProvider } from './DatabaseProvider';\nexport { ProfileDatabaseContextProvider };\n";
    expect(await messagesFor(code, 'src/providers/OtherProvider.tsx')).toHaveLength(1);
  });

  it('allows useDb and useDeviceSettings everywhere', async () => {
    const code =
      "import { useDb, useDeviceSettings } from '@/providers/DatabaseProvider';\nuseDb();\nuseDeviceSettings();\n";
    expect(await messagesFor(code, 'src/features/settings/hooks/useExample.ts')).toEqual([]);
  });

  it('allows ProfileDatabaseProvider itself', async () => {
    const code =
      "import { useDeviceDatabase, ProfileDatabaseContextProvider } from './DatabaseProvider';\nuseDeviceDatabase();\nexport { ProfileDatabaseContextProvider };\n";
    expect(await messagesFor(code, 'src/providers/ProfileDatabaseProvider.tsx')).toEqual([]);
  });
});
