import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from '@/constants/limits';

import {
  AUTH_MESSAGES,
  passwordResetSchema,
  reauthenticationSchema,
  signInSchema,
  signUpSchema,
} from './auth';

/** Account rules (FR-AUTH-01, D-104). */

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message) ?? [];

describe('signUpSchema', () => {
  it('accepts a valid email and a long enough password, trimming and lower-casing the email', () => {
    expect(signUpSchema.parse({ email: '  Hadia@Example.COM ', password: 'a'.repeat(8) })).toEqual({
      email: 'hadia@example.com',
      password: 'aaaaaaaa',
    });
  });

  it.each(['', 'not-an-email', 'a@', '@b.com', 'a b@c.com', `${'a'.repeat(250)}@b.com`])(
    'rejects the email %p',
    (email) => {
      expect(messages(signUpSchema.safeParse({ email, password: 'password1' }))).toContain(
        AUTH_MESSAGES.emailInvalid,
      );
    },
  );

  it(`needs at least ${PASSWORD_MIN_LENGTH} characters, and keeps spaces as part of it`, () => {
    expect(messages(signUpSchema.safeParse({ email: 'a@b.com', password: 'a'.repeat(7) }))).toEqual(
      [AUTH_MESSAGES.passwordTooShort],
    );
    expect(signUpSchema.parse({ email: 'a@b.com', password: ' pass  1 ' }).password).toBe(
      ' pass  1 ',
    );
  });

  it(`allows at most ${PASSWORD_MAX_BYTES} UTF-8 bytes`, () => {
    expect(
      signUpSchema.safeParse({ email: 'a@b.com', password: 'a'.repeat(PASSWORD_MAX_BYTES) })
        .success,
    ).toBe(true);
    expect(
      messages(
        signUpSchema.safeParse({ email: 'a@b.com', password: 'a'.repeat(PASSWORD_MAX_BYTES + 1) }),
      ),
    ).toEqual([AUTH_MESSAGES.passwordTooLong]);
    // 25 × "ہ" (2 bytes each) + 23 × "a" = 73 bytes, although only 48 characters.
    expect(
      messages(
        signUpSchema.safeParse({ email: 'a@b.com', password: 'ہ'.repeat(25) + 'a'.repeat(23) }),
      ),
    ).toEqual([AUTH_MESSAGES.passwordTooLong]);
  });
});

describe('signInSchema', () => {
  it('accepts any non-empty password (an older account may predate the minimum)', () => {
    expect(signInSchema.parse({ email: 'a@b.com', password: 'short' }).password).toBe('short');
  });

  it('has no upper limit (D-110)', () => {
    const long = 'a'.repeat(PASSWORD_MAX_BYTES + 1);
    const multiByte = 'é'.repeat(100); // 200 UTF-8 bytes
    expect(signInSchema.parse({ email: 'a@b.com', password: long }).password).toBe(long);
    expect(signInSchema.parse({ email: 'a@b.com', password: multiByte }).password).toBe(multiByte);
  });

  it('asks for a password when it is empty', () => {
    expect(messages(signInSchema.safeParse({ email: 'a@b.com', password: '' }))).toEqual([
      AUTH_MESSAGES.passwordEmpty,
    ]);
  });

  it('rejects anything that is not an object of two strings', () => {
    expect(signInSchema.safeParse(null).success).toBe(false);
    expect(signInSchema.safeParse({ email: 'a@b.com', password: 12345678 }).success).toBe(false);
  });
});

describe('passwordResetSchema (D-111)', () => {
  it('needs only the email, trimmed and lower-cased', () => {
    expect(passwordResetSchema.parse({ email: '  Hadia@Example.COM ' })).toEqual({
      email: 'hadia@example.com',
    });
  });

  it.each(['', 'not-an-email', 'a@'])('rejects the email %p', (email) => {
    expect(messages(passwordResetSchema.safeParse({ email }))).toEqual([
      AUTH_MESSAGES.emailInvalid,
    ]);
  });
});

describe('reauthenticationSchema (D-114)', () => {
  it('accepts any non-empty password and asks for one when empty', () => {
    expect(reauthenticationSchema.parse({ password: 'x' })).toEqual({ password: 'x' });
    expect(messages(reauthenticationSchema.safeParse({ password: '' }))).toEqual([
      AUTH_MESSAGES.passwordEmpty,
    ]);
  });
});
