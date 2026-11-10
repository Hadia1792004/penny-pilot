import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

/**
 * Navigation smoke tests against the real `app/` directory: every tab and placeholder
 * route renders, and the main navigation actions reach the right screen.
 */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('navigation', () => {
  it('opens on Home with the five tabs from D-04', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    expect(screen).toHavePathname('/');
    for (const tab of ['Home', 'Transactions', 'Budgets', 'Reports', 'Settings']) {
      expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
    }
  });

  it.each([
    ['/transactions', 'Transactions'],
    ['/budgets', 'No budgets yet'],
    ['/reports', 'No transactions in this period'],
    ['/settings', 'Manage categories'],
    ['/transaction/new', 'Add a transaction'],
    ['/transaction/42', 'Transaction 42'],
    ['/categories', 'Your categories'],
    ['/categories/new', 'Choose a name, type, icon and colour for a custom category.'],
    ['/categories/7', 'Category 7'],
    ['/about', 'What Hisaab does'],
  ])('renders %s', async (url, text) => {
    await renderRouter('./app', { initialUrl: url });

    expect(screen).toHavePathname(url);
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  it('opens Add Transaction from the floating Add button and closes it with Back', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Add transaction'));
    });
    expect(screen).toHavePathname('/transaction/new');

    await act(async () => {
      router.back();
    });
    expect(screen).toHavePathname('/');
  });

  it('keeps the tabs underneath a modal opened directly by URL', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await act(async () => {
      router.back();
    });
    expect(screen).toHavePathname('/');
  });

  it('shows the not-found screen for unknown routes', async () => {
    await renderRouter('./app', { initialUrl: '/does-not-exist' });

    expect(screen.getByText('Page not found')).toBeOnTheScreen();
  });
});
