import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

/** Add and Edit Transaction (UI_UX_AND_BRANDING.md §5.4), static in Phase 2. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

/** The native-stack header gets its title as a prop of its native config, not as text. */
const hasHeaderTitle = (result: Awaited<ReturnType<typeof renderRouter>>, title: string) =>
  (result.root?.queryAll((node) => node.props.title === title).length ?? 0) > 0;

const selectedCategories = () =>
  screen
    .getAllByRole('button')
    .filter((button) => button.props.accessibilityState?.selected)
    .map((button) => button.props.accessibilityLabel);

describe('Add Transaction', () => {
  it('opens as Expense with today’s date and the 9 expense categories (TC-TXN-01)', async () => {
    const result = await renderRouter('./app', { initialUrl: '/transaction/new' });

    expect(hasHeaderTitle(result, 'New transaction')).toBe(true);
    expect(screen.getByRole('tab', { name: 'Expense' })).toBeSelected();
    expect(screen.getByLabelText('Date, Today')).toBeOnTheScreen();
    for (const name of ['Food & Groceries', 'Transportation', 'Other Expense']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByRole('button', { name: 'Salary' })).toBeNull();
    expect(screen.getByText('0/200')).toBeOnTheScreen();
  });

  it('formats the amount while typing and counts note characters', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '1250.5');
      await fireEvent.changeText(screen.getByLabelText('Note'), 'Lunch');
    });

    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('1,250.5');
    expect(screen.getByText('5/200')).toBeOnTheScreen();
  });

  it('switching type clears the category and shows a hint (TC-TXN-04)', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await press('Food & Groceries');
    expect(selectedCategories()).toEqual(['Food & Groceries']);

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(selectedCategories()).toEqual([]);
    expect(screen.getByText('Choose an income category')).toBeOnTheScreen();
    for (const name of ['Salary', 'Freelancing', 'Allowance', 'Other Income']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByRole('button', { name: 'Food & Groceries' })).toBeNull();
  });

  it('hints only when a category is cleared, and ignores the selected type (TC-TXN-04)', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });
    const pressTab = async (name: string) => {
      await act(async () => {
        await fireEvent.press(screen.getByRole('tab', { name }));
      });
    };

    // Pressing the type that is already selected keeps the category.
    await press('Food & Groceries');
    await pressTab('Expense');
    expect(selectedCategories()).toEqual(['Food & Groceries']);
    expect(screen.queryByText(/^Choose an/)).toBeNull();

    // Back to Expense after choosing an income category: the hint names expense.
    await pressTab('Income');
    await press('Salary');
    await pressTab('Expense');
    expect(selectedCategories()).toEqual([]);
    expect(screen.getByText('Choose an expense category')).toBeOnTheScreen();
  });

  it('switching type with no category chosen shows no hint', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(screen.getByRole('tab', { name: 'Income' })).toBeSelected();
    expect(screen.queryByText(/^Choose an/)).toBeNull();
  });

  it('Save explains that saving arrives in Phase 3 (nothing is saved)', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await press('Save');
    expect(screen.getByText('Saving arrives in Phase 3.')).toBeOnTheScreen();
  });

  it('Close returns to Home and Manage opens Manage Categories', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/new' });

    await press('Manage');
    expect(screen).toHavePathname('/categories');
    await act(async () => {
      router.back();
    });

    await press('Close');
    expect(screen).toHavePathname('/');
  });
});

describe('Edit Transaction', () => {
  it('is filled in from the transaction (TC-TXN-05 layout)', async () => {
    const result = await renderRouter('./app', { initialUrl: '/transaction/1' });

    expect(hasHeaderTitle(result, 'Edit transaction')).toBe(true);
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('1,250');
    expect(selectedCategories()).toEqual(['Food & Groceries']);
    expect(screen.getByLabelText('Note').props.value).toBe('Lunch with friends');
  });

  it('shows an income transaction as Income', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/3' });

    expect(screen.getByRole('tab', { name: 'Income' })).toBeSelected();
    expect(selectedCategories()).toEqual(['Salary']);
    expect(screen.getByLabelText('Date, Yesterday')).toBeOnTheScreen();
  });

  it('asks before deleting: Cancel keeps it, Delete explains Phase 3 (TC-TXN-07/08 layout)', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/1' });

    await press('Delete transaction');
    const dialogTitle = screen.getByRole('header', { name: 'Delete this transaction?' });
    expect(dialogTitle).toBeOnTheScreen();
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();

    await press('Cancel');
    expect(screen.queryByText('Delete this transaction?')).toBeNull();

    await press('Delete transaction');
    await press(/^Delete$/);
    expect(screen.queryByText('Delete this transaction?')).toBeNull();
    expect(screen.getByText('Deleting arrives in Phase 3.')).toBeOnTheScreen();
  });

  it('shows "not found" for an unknown id', async () => {
    await renderRouter('./app', { initialUrl: '/transaction/42' });

    const notFound = screen.getByText('Transaction not found');
    expect(notFound).toBeOnTheScreen();
    expect(within(notFound.parent ?? notFound).queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
