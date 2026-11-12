import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('shows the title, message and footnote', async () => {
    await render(
      <EmptyState
        icon="list-outline"
        title="No transactions yet"
        message="Tap + to add one."
        footnote="Coming soon."
      />,
      { wrapper: ThemeProvider },
    );

    expect(screen.getByText('No transactions yet')).toBeOnTheScreen();
    expect(screen.getByText('Tap + to add one.')).toBeOnTheScreen();
    expect(screen.getByText('Coming soon.')).toBeOnTheScreen();
  });

  it('omits the footnote when none is given', async () => {
    await render(<EmptyState icon="list-outline" title="Empty" message="Nothing here." />, {
      wrapper: ThemeProvider,
    });

    expect(screen.queryByText('Coming soon.')).toBeNull();
  });

  it('shows an optional primary action', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon="pie-chart-outline"
        title="No budgets yet"
        message="Set a monthly budget to see how your spending compares."
        action={{ label: 'Set overall budget', onPress }}
      />,
      { wrapper: ThemeProvider },
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Set overall budget' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no button when no action is given', async () => {
    await render(<EmptyState icon="list-outline" title="Empty" message="Nothing here." />, {
      wrapper: ThemeProvider,
    });

    expect(screen.queryByRole('button')).toBeNull();
  });
});
