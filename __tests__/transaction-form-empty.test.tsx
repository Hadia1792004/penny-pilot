import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { TransactionType } from '@/lib/money';
import { renderApp } from '@/test/renderApp';

/** Add Transaction when a type has no active categories (§5.4). */

jest.mock('@/constants/categories', () => {
  const actual: typeof import('@/constants/categories') =
    jest.requireActual('@/constants/categories');
  return {
    ...actual,
    categoriesOfType: (type: TransactionType) =>
      type === 'income' ? [] : actual.categoriesOfType(type),
  };
});

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Add Transaction with no income categories', () => {
  it('says there are no active income categories instead of an empty grid', async () => {
    await renderApp({ initialUrl: '/transaction/new' });
    expect(screen.getByRole('button', { name: 'Food & Groceries' })).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(screen.getByText('No active income categories')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Food & Groceries' })).toBeNull();
    // Manage stays available so the user can add a category.
    expect(screen.getByRole('button', { name: 'Manage' })).toBeOnTheScreen();
  });
});
