import {
  accountDatabaseName,
  checkProfile,
  databaseBaseName,
  deletionStageOf,
  DEVICE_DATABASE_NAME,
  GUEST_DATABASE_NAME,
  isValidAccountUid,
  selectProfileDatabase,
  type ProfileMarkers,
} from './profileDatabase';

const GUEST = { kind: 'guest' } as const;
const account = (uid: string) => ({ kind: 'account', uid }) as const;
const markers = (values: Partial<ProfileMarkers> = {}): ProfileMarkers => ({
  accountUid: null,
  deletedAt: null,
  deletionStartedAt: null,
  ...values,
});

describe('selectProfileDatabase (D-122)', () => {
  it.each([
    ['fresh or guest-only phone, guest', null, GUEST, DEVICE_DATABASE_NAME],
    ['guest-only phone, first account login', null, account('X1'), 'hisaab-account-X1.db'],
    ['phone owned by U, U signed in', 'U1', account('U1'), DEVICE_DATABASE_NAME],
    ['phone owned by U, guest', 'U1', GUEST, GUEST_DATABASE_NAME],
    ['phone owned by U, another account', 'U1', account('Y1'), 'hisaab-account-Y1.db'],
  ] as const)('%s', (_case, owner, role, expected) => {
    expect(selectProfileDatabase(owner, role)).toEqual({ name: expected, role });
  });

  it('never gives an unowned hisaab.db to an account', () => {
    expect(selectProfileDatabase(null, account('X1')).name).not.toBe(DEVICE_DATABASE_NAME);
  });

  it('never gives an owned hisaab.db to the guest', () => {
    expect(selectProfileDatabase('U1', GUEST).name).not.toBe(DEVICE_DATABASE_NAME);
  });

  it('refuses a uid that could change the folder', () => {
    expect(() => selectProfileDatabase(null, account('../hisaab'))).toThrow(RangeError);
  });
});

describe('accountDatabaseName', () => {
  it('names the file after the uid', () => {
    expect(accountDatabaseName('aB3dE5gH7jK9mN1pQ3sT5vX7zA9c')).toBe(
      'hisaab-account-aB3dE5gH7jK9mN1pQ3sT5vX7zA9c.db',
    );
  });

  it.each(['', 'a/b', 'a\\b', '..', 'a.b', 'a b', 'x'.repeat(129)])('refuses %p', (uid) => {
    expect(isValidAccountUid(uid)).toBe(false);
    expect(() => accountDatabaseName(uid)).toThrow(RangeError);
  });

  it.each(['uid-1', 'a_b', 'x'.repeat(128)])('accepts %p', (uid) => {
    expect(isValidAccountUid(uid)).toBe(true);
  });
});

describe('checkProfile', () => {
  it('refuses a deleted account file for every profile', () => {
    const deleted = markers({ accountUid: 'Z1', deletedAt: '2026-11-21T10:00:00.000Z' });
    expect(checkProfile(deleted, GUEST)).toBe('deleted');
    expect(checkProfile(deleted, account('Z1'))).toBe('deleted');
    expect(checkProfile(deleted, account('Y1'))).toBe('deleted');
  });

  it('refuses an owned file to the guest', () => {
    expect(checkProfile(markers({ accountUid: 'U1' }), GUEST)).toBe('wrongOwner');
  });

  it("refuses another account's file", () => {
    expect(checkProfile(markers({ accountUid: 'U1' }), account('Y1'))).toBe('wrongOwner');
  });

  it("accepts the account's own file, an unclaimed file, and a guest file", () => {
    expect(checkProfile(markers({ accountUid: 'U1' }), account('U1'))).toBe('ok');
    expect(checkProfile(markers(), account('X1'))).toBe('ok');
    expect(checkProfile(markers(), GUEST)).toBe('ok');
  });

  it('does not block an unfinished deletion of an account that can still sign in', () => {
    const started = markers({ accountUid: 'U1', deletionStartedAt: '2026-11-21T10:00:00.000Z' });
    expect(checkProfile(started, account('U1'))).toBe('ok');
    expect(checkProfile(started, GUEST)).toBe('wrongOwner');
  });
});

describe('deletionStageOf (D-123)', () => {
  it.each([
    [null, null, null],
    ['2026-11-21T10:00:00.000Z', null, 'cloud_deleting'],
    ['2026-11-21T10:00:00.000Z', 'cloud_deleting', 'cloud_deleting'],
    ['2026-11-21T10:00:00.000Z', 'cloud_deleted', 'cloud_deleted'],
    [null, 'cloud_deleted', 'cloud_deleted'],
    ['2026-11-21T10:00:00.000Z', 'something else', 'cloud_deleting'],
  ] as const)('started %p, stage %p → %p', (startedAt, stage, expected) => {
    expect(deletionStageOf(startedAt, stage)).toBe(expected);
  });
});

describe('databaseBaseName', () => {
  it.each([
    ['hisaab.db', 'hisaab'],
    ['hisaab-guest.db', 'hisaab-guest'],
    ['hisaab-account-X1.db', 'hisaab-account-X1'],
    ['memory', 'memory'],
  ])('%s → %s', (name, base) => {
    expect(databaseBaseName(name)).toBe(base);
  });
});
