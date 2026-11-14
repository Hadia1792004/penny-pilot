import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { budgetFigures } from '@/lib/budgetStatus';
import { darkColors, lightColors } from '@/theme';
import { AppProviders } from '@/test/providers';

import { BudgetSnapshotCard } from './BudgetSnapshotCard';

/** Home budget snapshot (UI_UX_AND_BRANDING.md §5.3, FR-DSH-04, D-84). */

const mockScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme(),
}));

afterEach(() => {
  mockScheme.mockReturnValue('light');
});

describe('BudgetSnapshotCard', () => {
  it('prompts to set a monthly budget when there is none', async () => {
    const onOpen = jest.fn();
    await render(<BudgetSnapshotCard budget={null} onOpenBudgets={onOpen} />, {
      wrapper: AppProviders,
    });

    expect(screen.getByText('Set a monthly budget')).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Go to Budgets' }));
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows spent of limit, percentage and status as text (TC-DSH-05)', async () => {
    const onOpen = jest.fn();
    await render(
      <BudgetSnapshotCard budget={budgetFigures(850000, 1000000)} onOpenBudgets={onOpen} />,
      { wrapper: AppProviders },
    );

    const card = screen.getByRole('button', {
      name: 'Monthly budget, 8,500 rupees of 10,000 rupees, 85 percent, Warning',
    });
    expect(screen.getByText('Rs 8,500 of Rs 10,000')).toBeOnTheScreen();
    expect(screen.getByText('85%')).toBeOnTheScreen();
    expect(screen.getByText('Warning')).toBeOnTheScreen();
    expect(screen.queryByText('Set a monthly budget')).toBeNull();

    await act(async () => {
      await fireEvent.press(card);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows an over-budget percentage above 100 %', async () => {
    await render(
      <BudgetSnapshotCard budget={budgetFigures(900000, 800000)} onOpenBudgets={jest.fn()} />,
      { wrapper: AppProviders },
    );

    expect(screen.getByText('112%')).toBeOnTheScreen();
    expect(screen.getByText('Over budget')).toBeOnTheScreen();
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('colours the status label from the %s theme', async (scheme, colors) => {
    mockScheme.mockReturnValue(scheme);
    await render(
      <BudgetSnapshotCard budget={budgetFigures(850000, 1000000)} onOpenBudgets={jest.fn()} />,
      { wrapper: AppProviders },
    );

    expect(screen.getByText('Warning')).toHaveStyle({ color: colors.warning });
  });
});
