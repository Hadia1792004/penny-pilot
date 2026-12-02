import { AccessibilityInfo, StyleSheet, useColorScheme } from 'react-native';
import {
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
  within,
} from '@testing-library/react-native';

import { MINUS_SIGN } from '@/lib/money';
import { AppProviders } from '@/test/providers';
import {
  darkCategoryColors,
  darkColors,
  lightCategoryColors,
  lightColors,
  MIN_TOUCH_TARGET,
  size,
  withOpacity,
} from '@/theme';

import { BalanceCard } from './BalanceCard';
import { BudgetRow } from './BudgetRow';
import { CategoryIcon } from './CategoryIcon';
import { CategoryRow } from './CategoryRow';
import { CategoryTile } from './CategoryTile';
import { SectionHeader } from './SectionHeader';
import { StatCard } from './StatCard';
import { TransactionRow } from './TransactionRow';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

type Styled = { props: { style?: unknown } };
const flat = (element: Styled) => StyleSheet.flatten(element.props.style as never) ?? {};
const textColor = (text: string) => flat(screen.getByText(text)).color;

beforeEach(() => {
  jest.mocked(useColorScheme).mockReturnValue('light');
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CategoryIcon', () => {
  it.each([
    ['light', lightCategoryColors],
    ['dark', darkCategoryColors],
  ] as const)(
    'is a 40 dp tile with a 15 %% tint of the %s category colour, hidden from TalkBack',
    async (scheme, palette) => {
      jest.mocked(useColorScheme).mockReturnValue(scheme);
      const { root } = await render(<CategoryIcon icon="car-outline" color="cat.blue" />, {
        wrapper: AppProviders,
      });

      const tile = root?.queryAll(
        (node) => node.props.importantForAccessibility === 'no-hide-descendants',
      )[0];
      if (!tile) throw new Error('tile not rendered');
      expect(isHiddenFromAccessibility(tile)).toBe(true);
      expect(flat(tile)).toMatchObject({
        width: size.categoryTile,
        height: size.categoryTile,
        backgroundColor: withOpacity(palette['cat.blue'], 0.15),
      });
      const glyph = screen.getByText(/.+/, { includeHiddenElements: true });
      expect(flat(glyph).color).toBe(palette['cat.blue']);
    },
  );
});

describe('CategoryTile (D-38)', () => {
  it('shows the category name with the icon and is named by it', async () => {
    const onPress = jest.fn();
    await render(
      <CategoryTile name="Transportation" icon="car-outline" color="cat.blue" onPress={onPress} />,
      { wrapper: AppProviders },
    );

    const tile = screen.getByRole('button', { name: 'Transportation' });
    expect(within(tile).getByText('Transportation')).toBeOnTheScreen();
    expect(tile).not.toBeSelected();

    await fireEvent.press(tile);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('hyphenates a long name instead of splitting it mid-word on Android', async () => {
    await render(<CategoryTile name="Entertainment" icon="film-outline" color="cat.purple" />, {
      wrapper: AppProviders,
    });

    expect(screen.getByText('Entertainment').props.android_hyphenationFrequency).toBe('normal');
  });

  it('shows selection with a primary border as well as a tint', async () => {
    await render(
      <CategoryTile name="Salary" icon="briefcase-outline" color="cat.green" selected />,
      { wrapper: AppProviders },
    );

    const tile = screen.getByRole('button', { name: 'Salary' });
    expect(tile).toBeSelected();
    expect(flat(tile)).toMatchObject({
      borderColor: lightColors.primary,
      backgroundColor: lightColors.primarySoft,
    });
  });
});

describe('CategoryRow', () => {
  it('reads the name and the Default tag, and is at least 64 dp tall', async () => {
    const onPress = jest.fn();
    await render(
      <CategoryRow
        name="Healthcare"
        icon="medkit-outline"
        color="cat.red"
        isDefault
        onPress={onPress}
      />,
      { wrapper: AppProviders },
    );

    const row = screen.getByRole('button', { name: 'Healthcare, default category' });
    expect(within(row).getByText('Default')).toBeOnTheScreen();
    expect(flat(row).minHeight).toBe(size.listRowMinHeight);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no Default tag for a custom category', async () => {
    await render(
      <CategoryRow name="Gym" icon="medkit-outline" color="cat.red" onPress={jest.fn()} />,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('button', { name: 'Gym' })).toBeOnTheScreen();
    expect(screen.queryByText('Default')).toBeNull();
  });
});

describe('TransactionRow', () => {
  it('reads as one item starting with the spoken amount (§6)', async () => {
    const onPress = jest.fn();
    await render(
      <TransactionRow
        type="expense"
        amountMinor={125000}
        categoryName="Food & Groceries"
        categoryIcon="fast-food-outline"
        categoryColor="cat.orange"
        subtitle="Lunch"
        onPress={onPress}
      />,
      { wrapper: AppProviders },
    );

    const row = screen.getByRole('button', {
      name: 'Expense, 1,250 rupees, Food & Groceries, Lunch',
    });
    expect(flat(row).minHeight).toBe(size.listRowMinHeight);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['expense', 45000, `${MINUS_SIGN}Rs 450`, 'expense'],
    ['income', 2500000, '+Rs 25,000', 'income'],
  ] as const)('shows a %s amount as %s in the %s colour', async (type, minor, shown, color) => {
    await render(
      <TransactionRow
        type={type}
        amountMinor={minor}
        categoryName="Salary"
        categoryIcon="briefcase-outline"
        categoryColor="cat.green"
        onPress={jest.fn()}
      />,
      { wrapper: AppProviders },
    );

    expect(textColor(shown)).toBe(lightColors[color]);
    expect(flat(screen.getByText(shown)).fontVariant).toEqual(['tabular-nums']);
  });

  it('omits the subtitle when there is none', async () => {
    await render(
      <TransactionRow
        type="income"
        amountMinor={2500000}
        categoryName="Salary"
        categoryIcon="briefcase-outline"
        categoryColor="cat.green"
        onPress={jest.fn()}
      />,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('button', { name: 'Income, 25,000 rupees, Salary' })).toBeOnTheScreen();
  });
});

describe('BudgetRow', () => {
  it.each([
    ['onTrack', 'On track', 'income'],
    ['warning', 'Warning', 'warning'],
    ['limitReached', 'Limit reached', 'error'],
    ['overBudget', 'Over budget', 'error'],
  ] as const)('shows the %s status as text and colour', async (status, label, color) => {
    await render(
      <BudgetRow
        name="Food & Groceries"
        icon="fast-food-outline"
        color="cat.orange"
        spentMinor={850000}
        limitMinor={1000000}
        status={status}
        onPress={jest.fn()}
      />,
      { wrapper: AppProviders },
    );

    expect(textColor(label)).toBe(lightColors[color]);
    expect(
      flat(screen.getByTestId('progress-fill', { includeHiddenElements: true })).backgroundColor,
    ).toBe(lightColors[color]);
    expect(
      screen.getByRole('button', {
        name: `Food & Groceries budget, 8,500 rupees of 10,000 rupees, ${label}`,
      }),
    ).toBeOnTheScreen();
  });

  it('is at least the minimum touch target tall (D-133)', async () => {
    await render(
      <BudgetRow
        name="Food & Groceries"
        icon="fast-food-outline"
        color="cat.orange"
        spentMinor={850000}
        limitMinor={1000000}
        status="onTrack"
        onPress={jest.fn()}
      />,
      { wrapper: AppProviders },
    );

    expect(flat(screen.getByRole('button')).minHeight).toBe(MIN_TOUCH_TARGET);
  });

  it('shows "Rs 8,500 of Rs 10,000" and the share used', async () => {
    await render(
      <BudgetRow
        name="Food & Groceries"
        icon="fast-food-outline"
        color="cat.orange"
        spentMinor={850000}
        limitMinor={1000000}
        status="warning"
      />,
      { wrapper: AppProviders },
    );

    expect(screen.getByText('Rs 8,500 of Rs 10,000')).toBeOnTheScreen();
    expect(
      screen.getByRole('progressbar', { includeHiddenElements: true }).props.accessibilityValue.now,
    ).toBe(85);
  });

  it('is a read-only grouped item (not a disabled button) without onPress', async () => {
    await render(
      <BudgetRow
        name="Shopping"
        icon="bag-handle-outline"
        color="cat.pink"
        spentMinor={0}
        limitMinor={500000}
        status="onTrack"
      />,
      { wrapper: AppProviders },
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(
      screen.getByLabelText('Shopping budget, 0 rupees of 5,000 rupees, On track'),
    ).toBeOnTheScreen();
  });
});

describe('SectionHeader', () => {
  it('is a header with an optional trailing total', async () => {
    await render(<SectionHeader title="Today" trailing="−Rs 1,700" />, { wrapper: AppProviders });

    expect(screen.getByRole('header')).toHaveTextContent(/Today/);
    expect(textColor('Today')).toBe(lightColors.textSecondary);
    expect(screen.getByText('−Rs 1,700')).toBeOnTheScreen();
  });
});

describe('StatCard', () => {
  it.each([
    ['income', 'Income', 'income'],
    ['expense', 'Expenses', 'expense'],
  ] as const)('reads the %s label and spoken amount', async (type, label, color) => {
    await render(<StatCard label={label} amountMinor={5000000} type={type} />, {
      wrapper: AppProviders,
    });

    expect(screen.getByLabelText(`${label}, 50,000 rupees`)).toBeOnTheScreen();
    expect(screen.getByText('Rs 50,000')).toBeOnTheScreen();
    const icon = screen.getAllByText(/.+/, { includeHiddenElements: true })[0];
    expect(icon && flat(icon).color).toBe(lightColors[color]);
  });
});

describe('BalanceCard', () => {
  it('shows the balance in onPrimary on primary', async () => {
    await render(<BalanceCard balanceMinor={4574950} />, { wrapper: AppProviders });

    const card = screen.getByLabelText('Available balance, 45,749.50 rupees');
    expect(flat(card).backgroundColor).toBe(lightColors.primary);
    expect(textColor('Rs 45,749.50')).toBe(lightColors.onPrimary);
  });

  it('shows a given label instead, also to TalkBack (D-100)', async () => {
    await render(<BalanceCard balanceMinor={120000} label="Balance at end of October 2026" />, {
      wrapper: AppProviders,
    });

    expect(screen.getByText('Balance at end of October 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Balance at end of October 2026, 1,200 rupees')).toBeOnTheScreen();
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)(
    'shows a negative balance as "−Rs 500" in the readable onPrimary colour (%s, D-47)',
    async (scheme, palette) => {
      jest.mocked(useColorScheme).mockReturnValue(scheme);
      await render(<BalanceCard balanceMinor={-50000} />, { wrapper: AppProviders });

      const amount = screen.getByText(`${MINUS_SIGN}Rs 500`);
      expect(flat(amount).color).toBe(palette.onPrimary);
      expect(screen.getByLabelText('Available balance, minus 500 rupees')).toBeOnTheScreen();
    },
  );
});
