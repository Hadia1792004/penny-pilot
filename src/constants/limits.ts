/**
 * Shared limits, defined once and used by validation and tests (APP_ARCHITECTURE.md §6.1).
 * The database CHECK constraints in migration 1 (Phase 3) must use the same values.
 */

/** Largest transaction or budget amount in paisa: Rs 99,999,999.99 (DATABASE_DESIGN.md §6.1). */
export const MAX_AMOUNT_MINOR = 9_999_999_999;

/** Longest transaction note (FR-TXN-06, DATABASE_DESIGN.md §4.2). */
export const NOTE_MAX_LENGTH = 200;

/** Longest category name (FR-CAT-03, DATABASE_DESIGN.md §4.1). */
export const CATEGORY_NAME_MAX_LENGTH = 30;

/** Earliest transaction date (D-17, DATABASE_DESIGN.md §7); the latest is the device's today. */
export const EARLIEST_TRANSACTION_DATE = '2000-01-01';

/** Longest email address for an account (RFC 5321; D-104). */
export const EMAIL_MAX_LENGTH = 254;

/**
 * Shortest password for a new account (D-104); the Firebase project's password policy must not
 * ask for more, or the app would accept passwords the server refuses.
 */
export const PASSWORD_MIN_LENGTH = 8;

/**
 * Longest password in UTF-8 bytes, for a new account only. The limit came from Supabase (bcrypt
 * ignores anything after 72 bytes) and is kept for Create account; Sign in has no upper limit, so a
 * password set on Firebase's own pages (F4) always works (D-110).
 */
export const PASSWORD_MAX_BYTES = 72;

/** Seconds before a verification or password-reset email can be sent again (D-111). */
export const EMAIL_RESEND_COOLDOWN_SECONDS = 60;
