import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { APP_VERSION } from '@/constants/app';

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
    ['/budgets', 'Category budgets'],
    ['/reports', 'Spending by category'],
    ['/settings', 'Manage categories'],
    ['/transaction/new', 'Category'],
    ['/transaction/1', 'Category'],
    ['/transaction/42', 'Transaction not found'],
    ['/categories', 'Show archived'],
    ['/categories/new', 'Preview'],
    ['/categories/7', "Default categories can't be deleted, but you can archive them."],
    ['/about', 'What Hisaab does'],
    ['/welcome', 'Get Started'],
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

  it('returns Home from the not-found screen', async () => {
    await renderRouter('./app', { initialUrl: '/does-not-exist' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /Go to Home/ }));
    });
    expect(screen).toHavePathname('/');
  });

  it('switches tabs by pressing each tab button', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    const tabs = [
      ['Transactions', '/transactions'],
      ['Budgets', '/budgets'],
      ['Reports', '/reports'],
      ['Settings', '/settings'],
      ['Home', '/'],
    ] as const;
    for (const [tab, path] of tabs) {
      await act(async () => {
        await fireEvent.press(screen.getByLabelText(new RegExp(`^${tab}, tab`)));
      });
      expect(screen).toHavePathname(path);
      expect(screen.getByLabelText(new RegExp(`^${tab}, tab`))).toBeSelected();
    }
  });

  it('Settings → Manage categories → Add category, then Back twice returns to Settings (P1-06)', async () => {
    await renderRouter('./app', { initialUrl: '/settings' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /Manage categories/ }));
    });
    expect(screen).toHavePathname('/categories');
    expect(screen.getByText('Show archived')).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /Add category/ }));
    });
    expect(screen).toHavePathname('/categories/new');

    await act(async () => {
      router.back();
    });
    expect(screen).toHavePathname('/categories');

    await act(async () => {
      router.back();
    });
    expect(screen).toHavePathname('/settings');
  });

  it('Settings → About shows the version and data notice, and Back returns (P1-07)', async () => {
    await renderRouter('./app', { initialUrl: '/settings' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /About Hisaab/ }));
    });
    expect(screen).toHavePathname('/about');
    expect(screen.getByText(`Version ${APP_VERSION}`)).toBeOnTheScreen();
    expect(screen.getByText(/Your data is stored only on this phone/)).toBeOnTheScreen();

    await act(async () => {
      router.back();
    });
    expect(screen).toHavePathname('/settings');
  });
});
