import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Add Transaction when a type has no active categories (UI_UX_AND_BRANDING.md §5.4). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Add Transaction with no active income categories', () => {
  it('says so instead of an empty grid, and Manage stays available', async () => {
    await renderApp({
      initialUrl: '/transaction/new',
      setup: async (db) => {
        await db.run("UPDATE categories SET is_archived = 1 WHERE type = 'income'");
      },
    });
    expect(await screen.findByRole('button', { name: 'Food & Groceries' })).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(await screen.findByText('No active income categories')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Salary' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Manage' })).toBeOnTheScreen();
  });
});
