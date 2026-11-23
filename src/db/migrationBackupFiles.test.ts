import * as SQLite from 'expo-sqlite';

import { deleteMigrationBackups } from './migrationBackupFiles';

/** Deleting the pre-migration copies after Reset all data (D-101). */

afterEach(() => {
  jest.restoreAllMocks();
});

describe('deleteMigrationBackups', () => {
  it('deletes every copy name before the latest version', async () => {
    const remove = jest.spyOn(SQLite, 'deleteDatabaseAsync').mockResolvedValue(undefined);

    await deleteMigrationBackups();

    expect(remove.mock.calls).toEqual([
      ['hisaab-backup-v1.db'],
      ['hisaab-backup-v2.db'],
      ['hisaab-backup-v3.db'],
    ]);
  });

  it("deletes only the given profile's copies (D-122)", async () => {
    const remove = jest.spyOn(SQLite, 'deleteDatabaseAsync').mockResolvedValue(undefined);

    await deleteMigrationBackups('hisaab-guest.db');

    expect(remove.mock.calls).toEqual([
      ['hisaab-guest-backup-v1.db'],
      ['hisaab-guest-backup-v2.db'],
      ['hisaab-guest-backup-v3.db'],
    ]);
  });

  it('is quiet when there is no copy', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(SQLite, 'deleteDatabaseAsync')
      .mockRejectedValue(new Error('Database hisaab-backup-v1.db does not exist.'));

    await expect(deleteMigrationBackups()).resolves.toBeUndefined();
    expect(log).not.toHaveBeenCalled();
  });

  it('logs any other failure in development and carries on', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(SQLite, 'deleteDatabaseAsync').mockRejectedValue(new Error('disk I/O error'));

    await expect(deleteMigrationBackups()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(
      'A pre-migration backup could not be deleted.',
      expect.any(Error),
    );
  });
});
