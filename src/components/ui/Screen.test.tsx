import { render, screen } from '@testing-library/react-native';

import { AppProviders } from '@/test/providers';

import { AppText } from './AppText';
import { Screen } from './Screen';

/** Host scroll views rendered by `root` (RNTL v14 has no UNSAFE type queries). */
const scrollViews = (root: Awaited<ReturnType<typeof render>>['root']) =>
  root?.queryAll((node) => node.type === 'RCTScrollView') ?? [];

/** Screen layout (§2.3): scrolling by default; `scrollable={false}` for self-scrolling lists. */

describe('Screen', () => {
  it('wraps the title and content in a scroll view by default', async () => {
    const view = await render(
      <Screen title="Budgets">
        <AppText>Content</AppText>
      </Screen>,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('header', { name: 'Budgets' })).toBeOnTheScreen();
    expect(screen.getByText('Content')).toBeOnTheScreen();
    expect(scrollViews(view.root)).toHaveLength(1);
  });

  it('does not wrap the content when not scrollable, so a list can scroll itself', async () => {
    const view = await render(
      <Screen title="Transactions" scrollable={false}>
        <AppText>List</AppText>
      </Screen>,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('header', { name: 'Transactions' })).toBeOnTheScreen();
    expect(screen.getByText('List')).toBeOnTheScreen();
    expect(scrollViews(view.root)).toHaveLength(0);
  });
});
