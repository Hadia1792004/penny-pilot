import { MAX_AMOUNT_MINOR } from '@/constants/limits';

import {
  AMOUNT_MESSAGES,
  TRANSACTION_MESSAGES,
  transactionFormSchema,
  transactionInputSchema,
  type TransactionFormValues,
} from './transaction';

/** Transaction validation — TESTING_STRATEGY.md §7.4 (TC-VAL), UI_UX_AND_BRANDING.md §5.4. */

const TODAY = '2026-11-12';

const form = (overrides: Partial<TransactionFormValues> = {}): TransactionFormValues => ({
  type: 'expense',
  amountText: '1,250',
  categoryId: 1,
  date: TODAY,
  note: '',
  ...overrides,
});

/** The message for each failing field, e.g. `{ amountText: 'Enter an amount.' }`. */
function formErrors(values: TransactionFormValues): Record<string, string> {
  const result = transactionFormSchema(TODAY).safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
  );
}

describe('transactionFormSchema — amount', () => {
  it.each([
    ['', AMOUNT_MESSAGES.EMPTY], // TC-VAL-01
    ['0', AMOUNT_MESSAGES.ZERO], // TC-VAL-02
    ['0.00', AMOUNT_MESSAGES.ZERO],
    ['12.345', AMOUNT_MESSAGES.TOO_MANY_DECIMALS], // TC-VAL-05
    ['100000000', AMOUNT_MESSAGES.TOO_LARGE], // TC-VAL-07
    ['-5', AMOUNT_MESSAGES.INVALID], // TC-VAL-08
    ['abc', AMOUNT_MESSAGES.INVALID],
    ['1.2.3', AMOUNT_MESSAGES.INVALID],
    ['.', AMOUNT_MESSAGES.INVALID],
  ])('rejects %p with "%s"', (amountText, message) => {
    expect(formErrors(form({ amountText }))).toEqual({ amountText: message });
  });

  it.each([
    ['0.01', 1], // TC-VAL-03
    ['1,250.5', 125050], // TC-VAL-04
    ['99999999.99', MAX_AMOUNT_MINOR], // TC-VAL-06
  ])('accepts %p as %p paisa', (amountText, amountMinor) => {
    const result = transactionFormSchema(TODAY).parse(form({ amountText }));
    expect(result.amountMinor).toBe(amountMinor);
  });

  it('uses the exact messages from UI_UX_AND_BRANDING.md §5.4', () => {
    expect(AMOUNT_MESSAGES.EMPTY).toBe('Enter an amount.');
    expect(AMOUNT_MESSAGES.ZERO).toBe('Amount must be more than Rs 0.');
    expect(AMOUNT_MESSAGES.TOO_LARGE).toBe("Amount can't be more than Rs 99,999,999.99.");
    expect(AMOUNT_MESSAGES.TOO_MANY_DECIMALS).toBe('Use at most 2 decimal places.');
    expect(TRANSACTION_MESSAGES.category).toBe('Choose a category.');
    expect(TRANSACTION_MESSAGES.futureDate).toBe("Date can't be in the future.");
    expect(TRANSACTION_MESSAGES.noteTooLong).toBe('Note can be at most 200 characters.');
  });
});

describe('transactionFormSchema — category, date and note', () => {
  it('requires a category (TC-VAL-09)', () => {
    expect(formErrors(form({ categoryId: null }))).toEqual({
      categoryId: TRANSACTION_MESSAGES.category,
    });
  });

  it('reports every failing field at once', () => {
    expect(Object.keys(formErrors(form({ amountText: '', categoryId: null })))).toEqual([
      'amountText',
      'categoryId',
    ]);
  });

  it('rejects tomorrow (TC-VAL-10)', () => {
    expect(formErrors(form({ date: '2026-11-13' }))).toEqual({
      date: TRANSACTION_MESSAGES.futureDate,
    });
  });

  it.each(['2026-11-12', '2000-01-01', '2024-02-29'])('accepts the date %s (TC-VAL-11)', (date) => {
    expect(formErrors(form({ date }))).toEqual({});
  });

  it.each(['1999-12-31', '2026-02-30', '2026-1-5', ''])(
    'rejects the date %p (TC-VAL-12)',
    (date) => {
      expect(formErrors(form({ date }))).toEqual({ date: TRANSACTION_MESSAGES.dateRange });
    },
  );

  it('accepts a 200-character note and rejects 201 (TC-VAL-13, 14)', () => {
    expect(formErrors(form({ note: 'x'.repeat(200) }))).toEqual({});
    expect(formErrors(form({ note: 'x'.repeat(201) }))).toEqual({
      note: TRANSACTION_MESSAGES.noteTooLong,
    });
  });

  it('stores a note of only spaces as no note (TC-VAL-15)', () => {
    expect(transactionFormSchema(TODAY).parse(form({ note: '   ' })).note).toBeNull();
  });

  it('trims the note', () => {
    expect(transactionFormSchema(TODAY).parse(form({ note: '  Lunch  ' })).note).toBe('Lunch');
  });

  it('converts valid values to a service input', () => {
    expect(
      transactionFormSchema(TODAY).parse(
        form({ type: 'income', amountText: '25,000', categoryId: 10, note: 'November salary' }),
      ),
    ).toEqual({
      type: 'income',
      amountMinor: 2500000,
      categoryId: 10,
      date: TODAY,
      note: 'November salary',
    });
  });
});

describe('transactionInputSchema (service re-validation)', () => {
  const input = {
    type: 'expense',
    amountMinor: 125050,
    categoryId: 1,
    date: TODAY,
    note: null,
  };
  const valid = (overrides: Record<string, unknown>) =>
    transactionInputSchema(TODAY).safeParse({ ...input, ...overrides }).success;

  it('accepts a valid input', () => {
    expect(valid({})).toBe(true);
  });

  it.each([0, -1, 12.5, MAX_AMOUNT_MINOR + 1, Number.NaN])('rejects amount %p', (amountMinor) => {
    expect(valid({ amountMinor })).toBe(false);
  });

  it.each([1, MAX_AMOUNT_MINOR])('accepts amount %p', (amountMinor) => {
    expect(valid({ amountMinor })).toBe(true);
  });

  it.each(['transfer', '', 'Expense'])('rejects the type %p', (type) => {
    expect(valid({ type })).toBe(false);
  });

  it.each([0, -3, 1.5])('rejects the category id %p', (categoryId) => {
    expect(valid({ categoryId })).toBe(false);
  });

  it.each(['2026-11-13', '1999-12-31', '2026-02-30'])('rejects the date %s', (date) => {
    expect(valid({ date })).toBe(false);
  });

  it('turns an empty or blank note into null and keeps a trimmed note', () => {
    const parse = (note: string | null) =>
      transactionInputSchema(TODAY).parse({ ...input, note }).note;
    expect(parse('')).toBeNull();
    expect(parse('  ')).toBeNull();
    expect(parse(null)).toBeNull();
    expect(parse(' Lunch ')).toBe('Lunch');
  });

  it('rejects a note over 200 characters after trimming', () => {
    expect(valid({ note: 'x'.repeat(201) })).toBe(false);
    expect(valid({ note: ` ${'x'.repeat(200)} ` })).toBe(true);
  });

  it('defaults today to the device date', () => {
    expect(transactionInputSchema().safeParse({ ...input, date: '2000-01-01' }).success).toBe(true);
  });
});
