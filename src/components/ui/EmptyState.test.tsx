import { render, screen } from '@testing-library/react-native';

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
});
