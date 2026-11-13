import { CATEGORY_ICONS } from '@/constants/categories';
import { CATEGORY_NAME_MAX_LENGTH } from '@/constants/limits';
import { CATEGORY_COLOR_TOKENS } from '@/theme';

import {
  CATEGORY_MESSAGES,
  categoryCreateSchema,
  categoryInUseMessage,
  categoryUpdateSchema,
  duplicateCategoryMessage,
} from './category';

/** Category schemas and messages (FR-CAT-02–04, UI_UX_AND_BRANDING.md §5.10, D-63). */

const valid = { name: 'Gym', type: 'expense', icon: 'home-outline', color: 'cat.teal' };

function nameMessages(name: string): string[] {
  const result = categoryCreateSchema.safeParse({ ...valid, name });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('categoryCreateSchema', () => {
  it('accepts a valid category and trims the name (TC-CAT-05)', () => {
    expect(categoryCreateSchema.parse({ ...valid, name: '  Gym  ' })).toEqual(valid);
  });

  it.each([
    ['', CATEGORY_MESSAGES.nameEmpty],
    ['   ', CATEGORY_MESSAGES.nameEmpty],
    ['x'.repeat(CATEGORY_NAME_MAX_LENGTH + 1), CATEGORY_MESSAGES.nameTooLong],
  ])('rejects the name %p with the §5.10 message', (name, message) => {
    expect(nameMessages(name)).toEqual([message]);
  });

  it('accepts a name of exactly 30 characters, also after trimming spaces', () => {
    const thirty = 'x'.repeat(CATEGORY_NAME_MAX_LENGTH);
    expect(nameMessages(thirty)).toEqual([]);
    expect(nameMessages(` ${thirty} `)).toEqual([]);
  });

  it('gives the §5.10 messages exactly', () => {
    expect(CATEGORY_MESSAGES.nameEmpty).toBe('Enter a name.');
    expect(CATEGORY_MESSAGES.nameTooLong).toBe('Name can be at most 30 characters.');
    expect(CATEGORY_MESSAGES.hasBudgetHistory).toBe('Has budget history — archive it instead.');
    expect(CATEGORY_MESSAGES.defaultNotDeletable).toBe(
      "Default categories can't be deleted, but you can archive them.",
    );
  });

  it.each(CATEGORY_ICONS)('accepts the curated icon %s (D-60)', (icon) => {
    expect(categoryCreateSchema.safeParse({ ...valid, icon }).success).toBe(true);
  });

  it.each(['barbell-outline', 'not-an-icon', ''])('rejects the icon %p', (icon) => {
    expect(categoryCreateSchema.safeParse({ ...valid, icon }).success).toBe(false);
  });

  it.each(CATEGORY_COLOR_TOKENS)('accepts the colour token %s', (color) => {
    expect(categoryCreateSchema.safeParse({ ...valid, color }).success).toBe(true);
  });

  it.each(['#2563EB', 'blue', 'cat.black'])('rejects the colour %p', (color) => {
    expect(categoryCreateSchema.safeParse({ ...valid, color }).success).toBe(false);
  });

  it.each(['transfer', '', undefined])('rejects the type %p', (type) => {
    expect(categoryCreateSchema.safeParse({ ...valid, type }).success).toBe(false);
  });
});

describe('categoryUpdateSchema', () => {
  const edit = { name: 'Gym', icon: 'home-outline', color: 'cat.teal' };

  it('accepts a name, icon and colour change', () => {
    expect(categoryUpdateSchema.parse({ ...edit, name: ' Fitness ' })).toEqual({
      ...edit,
      name: 'Fitness',
    });
  });

  it('rejects an input that tries to change the type (TC-CAT-06)', () => {
    expect(categoryUpdateSchema.safeParse({ ...edit, type: 'income' }).success).toBe(false);
  });

  it('applies the same name rules as creating', () => {
    expect(categoryUpdateSchema.safeParse({ ...edit, name: ' ' }).success).toBe(false);
  });
});

describe('messages built from stored data (D-63)', () => {
  it('names the type, or says the duplicate is archived', () => {
    expect(duplicateCategoryMessage('expense', 'Food', false)).toBe(
      "You already have an expense category called 'Food'.",
    );
    expect(duplicateCategoryMessage('income', 'Salary', false)).toBe(
      "You already have an income category called 'Salary'.",
    );
    expect(duplicateCategoryMessage('expense', 'Food', true)).toBe(
      "You already have an archived category called 'Food'. Restore it instead?",
    );
  });

  it('counts transactions in the singular and plural', () => {
    expect(categoryInUseMessage(1)).toBe('Used by 1 transaction — archive it instead.');
    expect(categoryInUseMessage(12)).toBe('Used by 12 transactions — archive it instead.');
  });

  it('has a not-found message for the Edit Category screen', () => {
    expect(CATEGORY_MESSAGES.notFound).toBe('This category no longer exists.');
  });
});
