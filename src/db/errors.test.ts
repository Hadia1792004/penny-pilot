import { CATEGORY_MESSAGES } from '@/validation/category';

import { classifyDbError, DbError, TRIGGER_ERROR_CODES } from './client';
import { ERROR_MESSAGES, errorCode, GENERIC_ERROR_MESSAGE, logError, userMessage } from './errors';
import { SchemaVersionError } from './migrate';

/** Error → message mapping (DATABASE_DESIGN.md §11, APP_ARCHITECTURE.md §7, task 11). */

class ServiceError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(`${code}: detail`);
    this.code = code;
  }
}

describe('userMessage', () => {
  it.each([
    ['CATEGORY_TYPE_MISMATCH', "This category doesn't match the transaction type."],
    ['CATEGORY_ARCHIVED', 'This category is archived. Choose another one.'],
    ['CATEGORY_TYPE_IMMUTABLE', "A category's type can't be changed."],
    [
      'DEFAULT_CATEGORY_NOT_DELETABLE',
      "Default categories can't be deleted, but you can archive them.",
    ],
    ['BUDGET_CATEGORY_NOT_EXPENSE', 'Budgets can only be set for expense categories.'],
    ['FOREIGN_KEY', 'This category is used by transactions or budgets — archive it instead.'],
  ] as const)('maps the database code %s to the §11 message', (code, message) => {
    expect(userMessage(new DbError(code, 'raw library text'))).toBe(message);
  });

  it('has a message for every trigger code the schema can raise', () => {
    for (const code of TRIGGER_ERROR_CODES) expect(ERROR_MESSAGES[code]).toBeDefined();
  });

  it('maps service codes the same way as database codes', () => {
    expect(userMessage(new ServiceError('CATEGORY_ARCHIVED'))).toBe(
      ERROR_MESSAGES.CATEGORY_ARCHIVED,
    );
    expect(userMessage(new ServiceError('NOT_FOUND'))).toBe('This transaction no longer exists.');
    expect(userMessage(new ServiceError('CATEGORY_NOT_FOUND'))).toBe(
      'This category no longer exists. Choose another one.',
    );
  });

  it('maps the budget service codes (D-81)', () => {
    expect(userMessage(new ServiceError('BUDGET_NOT_FOUND'))).toBe('This budget no longer exists.');
    expect(userMessage(new ServiceError('BUDGET_CATEGORY_NOT_EXPENSE'))).toBe(
      'Budgets can only be set for expense categories.',
    );
  });

  it('maps the category service codes that have a fixed §5.10 message', () => {
    expect(userMessage(new ServiceError('CATEGORY_HAS_BUDGET_HISTORY'))).toBe(
      CATEGORY_MESSAGES.hasBudgetHistory,
    );
    expect(userMessage(new ServiceError('DEFAULT_CATEGORY_NOT_DELETABLE'))).toBe(
      "Default categories can't be deleted, but you can archive them.",
    );
    // Worded by the form from the error's details, so they use the fallback here.
    expect(userMessage(new ServiceError('DUPLICATE_CATEGORY_NAME'), 'x')).toBe('x');
    expect(userMessage(new ServiceError('CATEGORY_IN_USE'), 'x')).toBe('x');
  });

  it.each(['UNIQUE', 'CHECK', 'NOT_NULL', 'INVALID_PARAM', 'UNKNOWN'] as const)(
    'uses the fallback for %s (forms show field messages first)',
    (code) => {
      expect(userMessage(new DbError(code, 'x'), 'Could not save.')).toBe('Could not save.');
      expect(userMessage(new DbError(code, 'x'))).toBe(GENERIC_ERROR_MESSAGE);
    },
  );

  it('never shows raw SQL or library text', () => {
    const raw = classifyDbError(
      new Error('Error code 1: near "SELEC": syntax error in \'SELEC * FROM transactions\''),
    );

    expect(userMessage(raw)).toBe(GENERIC_ERROR_MESSAGE);
    expect(userMessage(new Error('UNIQUE constraint failed: categories.name'))).toBe(
      GENERIC_ERROR_MESSAGE,
    );
    expect(userMessage('a thrown string')).toBe(GENERIC_ERROR_MESSAGE);
    expect(userMessage(null)).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('uses the fallback for an unknown service code and a newer database', () => {
    expect(userMessage(new ServiceError('INVALID_INPUT'), 'Fix the fields.')).toBe(
      'Fix the fields.',
    );
    expect(userMessage(new SchemaVersionError(5, 1))).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('the generic message is the one in APP_ARCHITECTURE.md §7', () => {
    expect(GENERIC_ERROR_MESSAGE).toBe('Something went wrong. Please try again.');
  });
});

describe('errorCode', () => {
  it('reads database, service and schema-version codes; null otherwise', () => {
    expect(errorCode(new DbError('CHECK', 'x'))).toBe('CHECK');
    expect(errorCode(new ServiceError('NOT_FOUND'))).toBe('NOT_FOUND');
    expect(errorCode(new SchemaVersionError(2, 1))).toBe('SCHEMA_TOO_NEW');
    expect(errorCode(new Error('plain'))).toBeNull();
    expect(errorCode({ code: 'NOT_AN_ERROR' })).toBeNull();
    expect(errorCode(Object.assign(new Error('x'), { code: 42 }))).toBeNull();
  });
});

describe('logError', () => {
  it('logs the code and the library detail in development', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new DbError('CHECK', 'CHECK constraint failed: amount_minor > 0');

    logError('Saving failed.', error);

    expect(consoleError).toHaveBeenCalledWith(
      'Saving failed.',
      { code: 'CHECK', detail: 'CHECK constraint failed: amount_minor > 0' },
      error,
    );
    consoleError.mockRestore();
  });

  it('logs nothing in a release build', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const globals = globalThis as { __DEV__?: boolean };
    const previous = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      logError('Saving failed.', new Error('x'));
    } finally {
      globals.__DEV__ = previous;
    }

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
