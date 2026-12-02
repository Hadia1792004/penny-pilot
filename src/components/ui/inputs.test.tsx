import {
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
} from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

import type { TransactionType } from '@/lib/money';
import { darkColors, lightColors, MIN_TOUCH_TARGET, size, ThemeProvider } from '@/theme';

import { AmountInput } from './AmountInput';
import { Chip } from './Chip';
import { SegmentedControl } from './SegmentedControl';
import { BUDGET_STATUS, StatusChip } from './StatusChip';
import { TextField } from './TextField';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

type Styled = { props: { style?: unknown } };
const flat = (element: Styled) => StyleSheet.flatten(element.props.style as never) ?? {};

/** The bordered box around a text input. */
const fieldBox = (label: string) => {
  const box = screen.getByLabelText(label).parent;
  if (!box) throw new Error('input has no container');
  return flat(box);
};

beforeEach(() => {
  jest.mocked(useColorScheme).mockReturnValue('light');
});

describe('TextField', () => {
  it('shows its label, passes typed text on, and has a 52 dp field with a 1 dp border', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Note" value="" onChangeText={onChangeText} />, {
      wrapper: ThemeProvider,
    });

    expect(screen.getByText('Note')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Lunch');

    expect(onChangeText).toHaveBeenCalledWith('Lunch');
    expect(fieldBox('Note')).toMatchObject({
      minHeight: size.inputHeight,
      borderWidth: 1,
      borderColor: lightColors.border,
      backgroundColor: lightColors.surfaceAlt,
    });
  });

  it('shows a 2 dp primary border while focused (§3.2)', async () => {
    await render(<TextField label="Note" value="" onChangeText={jest.fn()} />, {
      wrapper: ThemeProvider,
    });

    await fireEvent(screen.getByLabelText('Note'), 'focus');
    expect(fieldBox('Note')).toMatchObject({ borderWidth: 2, borderColor: lightColors.primary });

    await fireEvent(screen.getByLabelText('Note'), 'blur');
    expect(fieldBox('Note')).toMatchObject({ borderWidth: 1, borderColor: lightColors.border });
  });

  it('shows the error with a 2 dp error border instead of the helper text, even when focused', async () => {
    await render(
      <TextField
        label="Name"
        value=""
        onChangeText={jest.fn()}
        helperText="Up to 30 characters"
        error="Enter a name."
      />,
      { wrapper: ThemeProvider },
    );
    await fireEvent(screen.getByLabelText('Name'), 'focus');

    expect(fieldBox('Name')).toMatchObject({ borderWidth: 2, borderColor: lightColors.error });
    const message = screen.getByText('Enter a name.');
    expect(flat(message).color).toBe(lightColors.error);
    expect(message.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.queryByText('Up to 30 characters')).toBeNull();
  });

  it('shows helper text and a character counter', async () => {
    await render(
      <TextField
        label="Note"
        value="Lunch"
        onChangeText={jest.fn()}
        helperText="Optional"
        maxLength={200}
        showCounter
      />,
      { wrapper: ThemeProvider },
    );

    expect(screen.getByText('Optional')).toBeOnTheScreen();
    expect(screen.getByText('5/200')).toBeOnTheScreen();
    expect(screen.getByLabelText('Note').props.maxLength).toBe(200);
  });

  it('search variant: no visible label, a placeholder, and a clear button only when not empty', async () => {
    function Search() {
      const [query, setQuery] = useState('');
      return (
        <TextField
          variant="search"
          label="Search transactions"
          value={query}
          onChangeText={setQuery}
        />
      );
    }
    await render(<Search />, { wrapper: ThemeProvider });
    const input = () => screen.getByLabelText('Search transactions');

    expect(screen.queryByText('Search transactions')).toBeNull();
    expect(input().props.placeholder).toBe('Search transactions');
    expect(screen.queryByRole('button', { name: 'Clear search transactions' })).toBeNull();

    await fireEvent.changeText(input(), 'uber');
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search transactions' }));

    expect(input().props.value).toBe('');
  });

  describe('password field with a trailing button (D-105)', () => {
    function Password() {
      const [shown, setShown] = useState(false);
      return (
        <TextField
          label="Password"
          value="secret"
          onChangeText={() => {}}
          secureTextEntry={!shown}
          autoComplete="password"
          trailingAction={{
            icon: shown ? 'eye-off-outline' : 'eye-outline',
            accessibilityLabel: shown ? 'Hide password' : 'Show password',
            onPress: () => setShown((value) => !value),
          }}
        />
      );
    }

    it.each(['light', 'dark'] as const)(
      'hides the text until the labelled button shows it, in the %s theme',
      async (scheme) => {
        jest.mocked(useColorScheme).mockReturnValue(scheme);
        const colors = scheme === 'dark' ? darkColors : lightColors;
        await render(<Password />, { wrapper: ThemeProvider });
        const input = () => screen.getByLabelText('Password');

        expect(input().props.secureTextEntry).toBe(true);
        expect(input().props.autoComplete).toBe('password');
        expect(fieldBox('Password').backgroundColor).toBe(colors.surfaceAlt);

        await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
        expect(input().props.secureTextEntry).toBe(false);

        await fireEvent.press(screen.getByRole('button', { name: 'Hide password' }));
        expect(input().props.secureTextEntry).toBe(true);
      },
    );

    it('the button has a 48 dp touch area and the field leaves no right padding for it', async () => {
      await render(<Password />, { wrapper: ThemeProvider });

      const button = flat(screen.getByRole('button', { name: 'Show password' }));
      expect(button.minWidth ?? button.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(fieldBox('Password').paddingRight).toBe(0);
    });
  });
});

describe('AmountInput', () => {
  function Controlled({ type }: { type: TransactionType }) {
    const [amount, setAmount] = useState('');
    return <AmountInput value={amount} onChangeText={setAmount} type={type} />;
  }
  const input = () => screen.getByLabelText('Amount in rupees');

  it('uses the numeric keyboard, adds thousands separators and keeps 2 decimals', async () => {
    await render(<Controlled type="expense" />, { wrapper: ThemeProvider });

    expect(input().props.keyboardType).toBe('decimal-pad');
    await fireEvent.changeText(input(), '1250.5');
    expect(input().props.value).toBe('1,250.5');

    await fireEvent.changeText(input(), '1250.567');
    expect(input().props.value).toBe('1,250.56');
  });

  it.each([
    ['expense', lightColors.expense],
    ['income', lightColors.income],
  ] as const)('colours a %s amount once a value is entered', async (type, color) => {
    await render(<Controlled type={type} />, { wrapper: ThemeProvider });

    expect(flat(input()).color).toBe(lightColors.textPrimary);
    await fireEvent.changeText(input(), '450');
    expect(flat(input()).color).toBe(color);
  });

  it('shows the "Rs" prefix without TalkBack reading it, and shows an error', async () => {
    await render(
      <AmountInput value="" onChangeText={jest.fn()} type="expense" error="Enter an amount." />,
      { wrapper: ThemeProvider },
    );

    const prefix = screen.getByText('Rs', { includeHiddenElements: true });
    expect(isHiddenFromAccessibility(prefix)).toBe(true);
    expect(flat(screen.getByText('Enter an amount.')).color).toBe(lightColors.error);
  });
});

describe('SegmentedControl', () => {
  const OPTIONS = [
    { value: 'expense', label: 'Expense' },
    { value: 'income', label: 'Income' },
  ] as const;

  it('marks the selected segment and reports a new choice', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        options={OPTIONS}
        value="expense"
        onChange={onChange}
        accessibilityLabel="Transaction type"
      />,
      { wrapper: ThemeProvider },
    );
    const expense = screen.getByRole('tab', { name: 'Expense' });

    expect(expense).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Income' })).not.toBeSelected();
    expect(flat(expense).backgroundColor).toBe(lightColors.surface);

    await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    expect(onChange).toHaveBeenCalledWith('income');
  });

  it('gives each segment a 48 dp touch area', async () => {
    await render(
      <SegmentedControl
        options={OPTIONS}
        value="expense"
        onChange={jest.fn()}
        accessibilityLabel="Type"
      />,
      { wrapper: ThemeProvider },
    );

    const segment = screen.getByRole('tab', { name: 'Income' });
    const touchHeight = flat(segment).minHeight + 2 * segment.props.hitSlop;
    expect(touchHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });
});

describe('Chip', () => {
  it('shows selection with a border and a checkmark as well as colour', async () => {
    const onPress = jest.fn();
    await render(<Chip label="Food & Groceries" selected onPress={onPress} />, {
      wrapper: ThemeProvider,
    });
    const chip = screen.getByRole('button', { name: 'Food & Groceries' });

    expect(chip).toBeSelected();
    expect(flat(chip)).toMatchObject({
      backgroundColor: lightColors.primarySoft,
      borderColor: lightColors.primary,
    });
    // The label plus the checkmark glyph.
    expect(screen.getAllByText(/.+/, { includeHiddenElements: true })).toHaveLength(2);
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is unselected by default, with a 48 dp touch area', async () => {
    await render(<Chip label="Income" onPress={jest.fn()} />, { wrapper: ThemeProvider });
    const chip = screen.getByRole('button', { name: 'Income' });

    expect(chip).not.toBeSelected();
    expect(flat(chip).backgroundColor).toBe(lightColors.surfaceAlt);
    expect(flat(chip).minHeight + 2 * chip.props.hitSlop).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it('removable chip says what it removes and calls onRemove', async () => {
    const onRemove = jest.fn();
    await render(<Chip label="This month" onRemove={onRemove} />, { wrapper: ThemeProvider });

    await fireEvent.press(screen.getByRole('button', { name: 'Remove filter: This month' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe('StatusChip', () => {
  it.each([
    ['onTrack', 'On track', 'income'],
    ['warning', 'Warning', 'warning'],
    ['limitReached', 'Limit reached', 'error'],
    ['overBudget', 'Over budget', 'error'],
  ] as const)('%s shows the text "%s" in the %s colour (§3.3)', async (status, label, color) => {
    expect(BUDGET_STATUS[status]).toEqual({ label, color });

    const { unmount } = await render(<StatusChip status={status} />, { wrapper: ThemeProvider });
    expect(flat(screen.getByText(label)).color).toBe(lightColors[color]);
    await unmount();

    jest.mocked(useColorScheme).mockReturnValue('dark');
    await render(<StatusChip status={status} />, { wrapper: ThemeProvider });
    expect(flat(screen.getByText(label)).color).toBe(darkColors[color]);
  });
});
