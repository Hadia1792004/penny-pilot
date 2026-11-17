/**
 * Money helpers on integer paisa (1 rupee = 100 paisa) — DATABASE_DESIGN.md §6, D-27.
 * Amounts never pass through floating-point numbers; formatting is custom, not `Intl`.
 */
import { MAX_AMOUNT_MINOR } from '@/constants/limits';

export type TransactionType = 'income' | 'expense';

/** Why an entered amount was rejected. User-facing messages are mapped in the form (Phase 3). */
export type AmountError = 'EMPTY' | 'INVALID' | 'TOO_MANY_DECIMALS' | 'ZERO' | 'TOO_LARGE';

export type ParseAmountResult = { ok: true; minor: number } | { ok: false; error: AmountError };

/** True minus sign (U+2212), used for negative amounts and expenses (§6.3). */
export const MINUS_SIGN = String.fromCharCode(0x2212);

const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;
const TOO_MANY_DECIMALS_PATTERN = /^\d+\.\d{3,}$/;

/**
 * Parses user input such as `1,250.5` into paisa (`125050`) using integer arithmetic only
 * (DATABASE_DESIGN.md §6.2).
 */
export function parseAmountToMinor(text: string): ParseAmountResult {
  // 1. Remove spaces and thousands separators.
  const cleaned = text.replace(/[\s,]/g, '');
  if (cleaned === '') {
    return { ok: false, error: 'EMPTY' };
  }

  // 2. Digits, optionally followed by "." and 1–2 digits.
  const match = AMOUNT_PATTERN.exec(cleaned);
  if (!match) {
    return {
      ok: false,
      error: TOO_MANY_DECIMALS_PATTERN.test(cleaned) ? 'TOO_MANY_DECIMALS' : 'INVALID',
    };
  }

  // 3. Rupees and paisa parts; pad paisa to 2 digits ("5" → "50").
  const rupeeDigits = match[1] ?? '';
  const paisaDigits = (match[2] ?? '').padEnd(2, '0');

  // 4. minor = rupees × 100 + paisa. Exact for every amount up to the maximum; an over-long
  // input becomes an inexact (or infinite) number, but it is still above the maximum below.
  const minor = Number(rupeeDigits) * 100 + Number(paisaDigits);

  // 5. Reject 0 and values above the maximum.
  if (minor === 0) {
    return { ok: false, error: 'ZERO' };
  }
  if (minor > MAX_AMOUNT_MINOR) {
    return { ok: false, error: 'TOO_LARGE' };
  }
  return { ok: true, minor };
}

/**
 * Formats paisa as rupees: `125000` → `Rs 1,250`, `125050` → `Rs 1,250.50`,
 * `-125000` → `−Rs 1,250` (DATABASE_DESIGN.md §6.3).
 *
 * Throws a RangeError for a value that is not a safe integer: such a total is a data error and
 * must never be displayed as if it were correct (§6.5).
 */
export function formatMinor(minor: number): string {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`Amount must be a safe integer number of paisa, got ${minor}.`);
  }
  const sign = minor < 0 ? MINUS_SIGN : '';
  const absolute = Math.abs(minor);
  const paisa = absolute % 100;
  // Exact: absolute − paisa is a multiple of 100, so no rounding is involved.
  const rupees = (absolute - paisa) / 100;

  const grouped = String(rupees).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimals = paisa === 0 ? '' : `.${String(paisa).padStart(2, '0')}`;
  return `${sign}Rs ${grouped}${decimals}`;
}

/**
 * Formats paisa as a plain decimal for files such as the CSV export (D-94): always two decimals,
 * no currency and no grouping — `125000` → `1250.00`, `5` → `0.05`, `-125000` → `-1250.00`
 * (ASCII minus, so spreadsheets read it as a number). Throws like `formatMinor`.
 */
export function formatMinorPlain(minor: number): string {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`Amount must be a safe integer number of paisa, got ${minor}.`);
  }
  const absolute = Math.abs(minor);
  const paisa = absolute % 100;
  const rupees = (absolute - paisa) / 100;
  return `${minor < 0 ? '-' : ''}${rupees}.${String(paisa).padStart(2, '0')}`;
}

/**
 * Net amount with an explicit sign, e.g. a daily net in Transactions (§5.5):
 * `4680000` → `+Rs 46,800`, `-170000` → `−Rs 1,700`, `0` → `Rs 0`.
 */
export function formatSignedMinor(minor: number): string {
  return minor > 0 ? `+${formatMinor(minor)}` : formatMinor(minor);
}

/**
 * Amount as TalkBack should read it (UI_UX_AND_BRANDING.md §6): `125000` → `1,250 rupees`,
 * `-50000` → `minus 500 rupees`. "Rs" and the minus glyph are not read reliably.
 */
export function formatMinorForSpeech(minor: number): string {
  const digits = formatMinor(Math.abs(minor)).replace('Rs ', '');
  const unit = Math.abs(minor) === 100 ? 'rupee' : 'rupees';
  return `${minor < 0 ? 'minus ' : ''}${digits} ${unit}`;
}

/** Transaction amount as TalkBack should read it: `Expense, 1,250 rupees` (§6). */
export function formatTransactionAmountForSpeech(minor: number, type: TransactionType): string {
  return `${type === 'income' ? 'Income' : 'Expense'}, ${formatMinorForSpeech(minor)}`;
}

/**
 * Cleans what the user types into the amount field, as they type (UI_UX_AND_BRANDING.md §5.4):
 * digits and one decimal point only, at most 2 decimals, thousands separators shown.
 * `1250.5` → `1,250.5`, `12.345` → `12.34`, `.5` → `0.5`. A trailing point is kept while typing.
 * The result is not validated; `parseAmountToMinor` checks the final value.
 */
export function formatAmountInputText(text: string): string {
  const kept = text.replace(/[^\d.]/g, '');
  const pointIndex = kept.indexOf('.');
  const hasPoint = pointIndex !== -1;
  const integerDigits = hasPoint ? kept.slice(0, pointIndex) : kept;
  const decimalDigits = hasPoint
    ? kept
        .slice(pointIndex + 1)
        .replace(/\./g, '')
        .slice(0, 2)
    : '';

  // Drop leading zeros, but keep one "0" before the point ("0.5", not ".5").
  const integerPart = integerDigits.replace(/^0+(?=\d)/, '') || (hasPoint ? '0' : '');
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return hasPoint ? `${grouped}.${decimalDigits}` : grouped;
}

/**
 * `floor(a × b / c)`, exact (DATABASE_DESIGN.md §6.5): plain integers when `a × b` is a safe
 * integer, otherwise `BigInt` (verified in Hermes on the phone, P2-08). `a` and `b` must be safe
 * integers ≥ 0 and `c` a safe integer > 0. For display values only (percentages, shares).
 */
export function mulDiv(a: number, b: number, c: number): number {
  const valid =
    Number.isSafeInteger(a) &&
    a >= 0 &&
    Number.isSafeInteger(b) &&
    b >= 0 &&
    Number.isSafeInteger(c) &&
    c > 0;
  if (!valid)
    throw new RangeError(`mulDiv needs safe integers a, b ≥ 0 and c > 0 (${a}, ${b}, ${c}).`);
  const product = a * b;
  if (Number.isSafeInteger(product)) return Math.floor(product / c);
  return Number((BigInt(a) * BigInt(b)) / BigInt(c));
}

/**
 * `round(a × b / c)` with halves rounded up, exact like `mulDiv` (DATABASE_DESIGN.md §6.5: rounded
 * variants are built from the same helper). For display values only (category shares, D-86).
 */
export function mulDivRound(a: number, b: number, c: number): number {
  const quotient = mulDiv(a, b, c);
  // Remainder r = a × b − quotient × c, compared with c / 2 as 2r ≥ c, all in BigInt.
  const remainder = BigInt(a) * BigInt(b) - BigInt(quotient) * BigInt(c);
  return remainder * 2n >= BigInt(c) ? quotient + 1 : quotient;
}

/**
 * Transaction amount for lists: income `+Rs 25,000`, expense `−Rs 450` (§6.3).
 * `minor` is the stored (positive) transaction amount.
 */
export function formatTransactionAmount(minor: number, type: TransactionType): string {
  if (!(minor > 0)) {
    throw new RangeError(`A transaction amount must be positive, got ${minor}.`);
  }
  return `${type === 'income' ? '+' : MINUS_SIGN}${formatMinor(minor)}`;
}
