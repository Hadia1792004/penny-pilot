import { z } from 'zod';

import { EMAIL_MAX_LENGTH, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from '@/constants/limits';

/**
 * Account rules (FR-AUTH-01, D-104). The Account screen and the auth service use the same
 * schemas (APP_ARCHITECTURE.md §6); Firebase checks them again on the server (D-108).
 */

export const AUTH_MESSAGES = {
  emailInvalid: 'Enter a valid email address.',
  passwordEmpty: 'Enter your password.',
  passwordTooShort: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
  passwordTooLong: 'Password is too long.',
} as const;

const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

/** Email: trimmed and lower-cased, so the same address always means the same account. */
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX_LENGTH, { message: AUTH_MESSAGES.emailInvalid })
  .pipe(z.email({ message: AUTH_MESSAGES.emailInvalid }));

/** A password is never trimmed: spaces are part of it. */
const passwordSchema = z.string();

/** Creating an account: the minimum length and the byte limit apply. */
export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema
    .refine((value) => utf8Bytes(value) <= PASSWORD_MAX_BYTES, {
      message: AUTH_MESSAGES.passwordTooLong,
    })
    .refine((value) => value.length >= PASSWORD_MIN_LENGTH, {
      message: AUTH_MESSAGES.passwordTooShort,
    }),
});

/**
 * Signing in: any non-empty password, of any length — an older account may predate the minimum,
 * and a password set on Firebase's own pages may be longer than the sign-up limit (D-110).
 */
export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema.refine((value) => value.length > 0, {
    message: AUTH_MESSAGES.passwordEmpty,
  }),
});

/** Asking for a password-reset email: the same email rule (D-111). */
export const passwordResetSchema = z.object({ email: emailSchema });

/** Confirming the password before deleting the account (D-114): any non-empty password. */
export const reauthenticationSchema = z.object({
  password: z.string().refine((value) => value.length > 0, {
    message: AUTH_MESSAGES.passwordEmpty,
  }),
});

export type Credentials = z.output<typeof signInSchema>;
