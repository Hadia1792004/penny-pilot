import { CATEGORY_NAME_MAX_LENGTH, MAX_AMOUNT_MINOR, NOTE_MAX_LENGTH } from '@/constants/limits';

import {
  formatAmountInputText,
  formatMinor,
  formatMinorForSpeech,
  formatMinorPlain,
  formatSignedMinor,
  formatTransactionAmount,
  formatTransactionAmountForSpeech,
  MINUS_SIGN,
  mulDiv,
  mulDivRound,
  parseAmountToMinor,
} from './money';

describe('mulDiv (DATABASE_DESIGN.md §6.5)', () => {
  const reference = (a: number, b: number, c: number) =>
    Number((BigInt(a) * BigInt(b)) / BigInt(c));

  it.each([
    [850000, 100, 1000000],
    [1, 100, 3],
    [2, 3, 7],
    [0, 100, 5],
    [7, 0, 5],
    [MAX_AMOUNT_MINOR, 100, MAX_AMOUNT_MINOR],
  ])('floor(%p × %p / %p) with plain integers', (a, b, c) => {
    expect(mulDiv(a, b, c)).toBe(reference(a, b, c));
  });

  it.each([
    [Number.MAX_SAFE_INTEGER, 100, 7],
    [Number.MAX_SAFE_INTEGER, 1000, Number.MAX_SAFE_INTEGER - 1],
    [9_000_000_000_000, 9_999, 3],
  ])('floor(%p × %p / %p) exactly when the product is beyond the safe range', (a, b, c) => {
    expect(Number.isSafeInteger(a * b)).toBe(false);
    expect(mulDiv(a, b, c)).toBe(reference(a, b, c));
  });

  it('floors rather than rounds', () => {
    expect(mulDiv(2, 1, 3)).toBe(0);
    expect(mulDiv(5, 1, 3)).toBe(1);
  });

  it.each([
    [-1, 100, 5],
    [1, -1, 5],
    [1, 100, 0],
    [1, 100, -5],
    [1.5, 100, 5],
    [Number.MAX_SAFE_INTEGER + 1, 1, 5],
    [Number.NaN, 1, 5],
  ])('rejects (%p, %p, %p)', (a, b, c) => {
    expect(() => mulDiv(a, b, c)).toThrow(RangeError);
  });
});

describe('shared limits', () => {
  it('is Rs 99,999,999.99 in paisa (DATABASE_DESIGN.md §6.1)', () => {
    expect(MAX_AMOUNT_MINOR).toBe(9_999_999_999);
  });

  it('limit notes to 200 and category names to 30 characters (APP_ARCHITECTURE.md §6.1)', () => {
    expect(NOTE_MAX_LENGTH).toBe(200);
    expect(CATEGORY_NAME_MAX_LENGTH).toBe(30);
  });
});

describe('parseAmountToMinor', () => {
  // DATABASE_DESIGN.md §6.1 storage examples.
  it.each([
    ['1250', 125000],
    ['1,250.5', 125050],
    ['0.75', 75],
    ['99999999.99', 9_999_999_999],
  ])('stores %p as %d paisa (§6.1)', (text, minor) => {
    expect(parseAmountToMinor(text)).toEqual({ ok: true, minor });
  });

  // TESTING_STRATEGY.md §7.4, amount cases (messages are mapped by the form in Phase 3).
  it.each([
    ['TC-VAL-01', '', 'EMPTY'],
    ['TC-VAL-02', '0', 'ZERO'],
    ['TC-VAL-02', '0.00', 'ZERO'],
    ['TC-VAL-05', '12.345', 'TOO_MANY_DECIMALS'],
    ['TC-VAL-07', '100000000', 'TOO_LARGE'],
    ['TC-VAL-08', '-5', 'INVALID'],
    ['TC-VAL-08', 'abc', 'INVALID'],
    ['TC-VAL-08', '1.2.3', 'INVALID'],
    ['TC-VAL-08', '.', 'INVALID'],
  ])('%s: rejects %p with %s', (_id, text, error) => {
    expect(parseAmountToMinor(text)).toEqual({ ok: false, error });
  });

  it.each([
    ['TC-VAL-03', '0.01', 1],
    ['TC-VAL-04', '1,250.5', 125050],
    ['TC-VAL-06', '99999999.99', 9_999_999_999],
  ])('%s: accepts %p as %d paisa', (_id, text, minor) => {
    expect(parseAmountToMinor(text)).toEqual({ ok: true, minor });
  });

  it('removes spaces and thousands separators (§6.2 step 1)', () => {
    expect(parseAmountToMinor(' 1 250 ')).toEqual({ ok: true, minor: 125000 });
    expect(parseAmountToMinor('1,250,000')).toEqual({ ok: true, minor: 125_000_000 });
    expect(parseAmountToMinor('   ')).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('pads one decimal digit to paisa ("5" → 50) and accepts two', () => {
    expect(parseAmountToMinor('10.5')).toEqual({ ok: true, minor: 1050 });
    expect(parseAmountToMinor('10.05')).toEqual({ ok: true, minor: 1005 });
  });

  it('ignores leading zeros', () => {
    expect(parseAmountToMinor('0012')).toEqual({ ok: true, minor: 1200 });
  });

  it('requires digits before and after the decimal point (§6.2 step 2)', () => {
    expect(parseAmountToMinor('1.')).toEqual({ ok: false, error: 'INVALID' });
    expect(parseAmountToMinor('.5')).toEqual({ ok: false, error: 'INVALID' });
  });

  it('rejects everything above the maximum, including inputs too long for a safe number', () => {
    expect(parseAmountToMinor('100000000.00')).toEqual({ ok: false, error: 'TOO_LARGE' });
    expect(parseAmountToMinor('9'.repeat(30))).toEqual({ ok: false, error: 'TOO_LARGE' });
    expect(parseAmountToMinor('00099999999.99')).toEqual({ ok: true, minor: 9_999_999_999 });
  });

  it('TC-VAL-16: 0.10 + 0.20 adds up to exactly Rs 0.30', () => {
    const a = parseAmountToMinor('0.10');
    const b = parseAmountToMinor('0.20');
    if (!a.ok || !b.ok) throw new Error('expected both amounts to parse');

    expect(a.minor + b.minor).toBe(30);
    expect(formatMinor(a.minor + b.minor)).toBe('Rs 0.30');
  });
});

describe('formatMinor', () => {
  // DATABASE_DESIGN.md §6.3.
  it.each([
    [125000, 'Rs 1,250'],
    [125050, 'Rs 1,250.50'],
    [5, 'Rs 0.05'],
    [-125000, `${MINUS_SIGN}Rs 1,250`],
    [1_000_000_000, 'Rs 10,000,000'],
  ])('formats %d as %p (§6.3)', (minor, text) => {
    expect(formatMinor(minor)).toBe(text);
  });

  it('uses the true minus sign U+2212, not a hyphen', () => {
    expect(MINUS_SIGN).toHaveLength(1);
    expect(MINUS_SIGN.codePointAt(0)).toBe(0x2212);
    expect(formatMinor(-50_000).codePointAt(0)).toBe(0x2212);
    expect(formatMinor(-50_000)).not.toContain('-');
  });

  it('groups thousands in threes and shows decimals only when paisa is non-zero', () => {
    expect(formatMinor(0)).toBe('Rs 0');
    expect(formatMinor(100)).toBe('Rs 1');
    expect(formatMinor(99_900)).toBe('Rs 999');
    expect(formatMinor(100_000)).toBe('Rs 1,000');
    expect(formatMinor(125_000_000)).toBe('Rs 1,250,000');
    expect(formatMinor(10)).toBe('Rs 0.10');
    expect(formatMinor(-125_050)).toBe(`${MINUS_SIGN}Rs 1,250.50`);
    expect(formatMinor(MAX_AMOUNT_MINOR)).toBe('Rs 99,999,999.99');
  });

  it('formats totals up to the largest safe integer exactly', () => {
    expect(formatMinor(Number.MAX_SAFE_INTEGER)).toBe('Rs 90,071,992,547,409.91');
  });

  it.each([0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'refuses to display %p, which is not a safe integer (§6.5)',
    (value) => {
      expect(() => formatMinor(value)).toThrow(RangeError);
    },
  );

  it('round-trips every parsed amount', () => {
    for (const text of ['0.01', '0.75', '1', '1,250', '1,250.50', '99,999,999.99']) {
      const parsed = parseAmountToMinor(text);
      if (!parsed.ok) throw new Error(`expected ${text} to parse`);
      expect(formatMinor(parsed.minor)).toBe(`Rs ${text}`);
    }
  });
});

describe('formatMinorPlain (CSV export amounts, D-94)', () => {
  it.each([
    [0, '0.00'],
    [5, '0.05'],
    [50, '0.50'],
    [125000, '1250.00'],
    [125050, '1250.50'],
    [MAX_AMOUNT_MINOR, '99999999.99'],
    [-125050, '-1250.50'],
  ])('formats %d as %p: two decimals, no currency, no grouping', (minor, text) => {
    expect(formatMinorPlain(minor)).toBe(text);
  });

  it('uses the ASCII hyphen-minus for a negative amount, so spreadsheets read a number', () => {
    expect(formatMinorPlain(-1).charCodeAt(0)).toBe(0x2d);
  });

  it.each([1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('rejects %p', (value) => {
    expect(() => formatMinorPlain(value)).toThrow(RangeError);
  });
});

describe('formatTransactionAmount', () => {
  it('prefixes income with + and expense with − (§6.3, TC-TXN-02)', () => {
    expect(formatTransactionAmount(2_500_000, 'income')).toBe('+Rs 25,000');
    expect(formatTransactionAmount(45_000, 'expense')).toBe(`${MINUS_SIGN}Rs 450`);
    expect(formatTransactionAmount(125_050, 'expense')).toBe(`${MINUS_SIGN}Rs 1,250.50`);
  });

  it.each([0, -100])('rejects a non-positive transaction amount (%d)', (minor) => {
    expect(() => formatTransactionAmount(minor, 'income')).toThrow(RangeError);
  });
});

describe('formatAmountInputText (typing in the amount field, §5.4)', () => {
  it.each([
    ['', ''],
    ['1', '1'],
    ['1250', '1,250'],
    ['1250000', '1,250,000'],
    ['1,2,5,0', '1,250'],
    ['1250.', '1,250.'],
    ['1250.5', '1,250.5'],
    ['1250.50', '1,250.50'],
    ['12.345', '12.34'],
    ['1.2.3', '1.23'],
    ['.5', '0.5'],
    ['.', '0.'],
    ['0', '0'],
    ['0.0', '0.0'],
    ['0012', '12'],
    ['-5', '5'],
    ['abc12', '12'],
    [' 1 250 ', '1,250'],
  ])('%p → %p', (typed, shown) => {
    expect(formatAmountInputText(typed)).toBe(shown);
  });

  it('produces text that parses to the same paisa', () => {
    expect(parseAmountToMinor(formatAmountInputText('1250.5'))).toEqual({
      ok: true,
      minor: 125050,
    });
    expect(parseAmountToMinor(formatAmountInputText('99999999.99'))).toEqual({
      ok: true,
      minor: 9_999_999_999,
    });
  });
});

describe('spoken amounts for TalkBack (UI_UX_AND_BRANDING.md §6)', () => {
  it.each([
    [125000, '1,250 rupees'],
    [125050, '1,250.50 rupees'],
    [100, '1 rupee'],
    [5, '0.05 rupees'],
    [0, '0 rupees'],
    [-50000, 'minus 500 rupees'],
  ])('reads %d as %p', (minor, spoken) => {
    expect(formatMinorForSpeech(minor)).toBe(spoken);
  });

  it('reads a transaction as "Expense, 1,250 rupees"', () => {
    expect(formatTransactionAmountForSpeech(125000, 'expense')).toBe('Expense, 1,250 rupees');
    expect(formatTransactionAmountForSpeech(2_500_000, 'income')).toBe('Income, 25,000 rupees');
  });
});

describe('formatSignedMinor', () => {
  it.each([
    [4680000, '+Rs 46,800'],
    [-170000, `${MINUS_SIGN}Rs 1,700`],
    [0, 'Rs 0'],
  ])('formats %d as %p', (minor, text) => {
    expect(formatSignedMinor(minor)).toBe(text);
  });
});

describe('mulDivRound (§6.4 category share, D-86)', () => {
  it.each([
    [500000, 1000, 1000000, 500], // TC-REP-05: 50.0 %
    [300000, 1000, 1000000, 300],
    [1, 1000, 3, 333], // 333.33 → 333
    [2, 1000, 3, 667], // 666.67 → 667
    [1, 1, 2, 1], // half rounds up
    [1, 1, 4, 0], // a quarter rounds down
    [3, 1, 4, 1], // three quarters round up
    [0, 1000, 7, 0],
  ])('round(%p × %p / %p) = %p', (a, b, c, expected) => {
    expect(mulDivRound(a, b, c)).toBe(expected);
  });

  it('is exact beyond the safe integer range', () => {
    const a = Number.MAX_SAFE_INTEGER;
    const exact = (BigInt(a) * 1000n * 2n + 7n) / 14n; // round half up of a × 1000 / 7
    expect(mulDivRound(a, 1000, 7)).toBe(Number(exact));
  });

  it('rejects what mulDiv rejects', () => {
    expect(() => mulDivRound(1, 1000, 0)).toThrow(RangeError);
    expect(() => mulDivRound(-1, 1000, 3)).toThrow(RangeError);
  });
});
