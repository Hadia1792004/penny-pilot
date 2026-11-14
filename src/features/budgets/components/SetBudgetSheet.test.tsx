import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { BudgetError } from '@/features/budgets/services/budgetService';
import { AppProviders } from '@/test/providers';

import {
  BUDGET_REMOVE_FAILED_MESSAGE,
  BUDGET_SAVE_FAILED_MESSAGE,
  SetBudgetSheet,
  type BudgetSheetTarget,
} from './SetBudgetSheet';

/** Set Budget sheet (UI_UX_AND_BRANDING.md §5.6, FR-BUD-01–04, 10, D-82). */

const FOOD = { id: 1, name: 'Food & Groceries', icon: 'fast-food-outline', color: 'cat.orange' };
const TRANSPORT = { id: 2, name: 'Transportation', icon: 'bus-outline', color: 'cat.blue' };

async function open(
  target: BudgetSheetTarget,
  {
    onSave = jest.fn().mockResolvedValue(undefined),
    onRemove = jest.fn().mockResolvedValue(undefined),
  }: { onSave?: jest.Mock; onRemove?: jest.Mock } = {},
) {
  await render(
    <SetBudgetSheet
      target={target}
      monthLabel="November 2026"
      onClose={jest.fn()}
      onSave={onSave}
      onRemove={onRemove}
    />,
    { wrapper: AppProviders },
  );
  return { onSave, onRemove };
}

const press = async (name: string) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const typeLimit = async (text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), text);
  });
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SetBudgetSheet', () => {
  it('sets a new overall budget in paisa, with the "applies from" helper', async () => {
    const { onSave } = await open({ kind: 'overall', limitMinor: null });

    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(screen.getByText('Overall budget')).toBeOnTheScreen();
    expect(
      screen.getByText('Applies from November 2026 and repeats every month'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove budget' })).toBeNull();

    await typeLimit('20000');
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('20,000');
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({ categoryId: null, amountMinor: 2000000 });
  });

  it('pre-fills an existing category budget, with the category fixed', async () => {
    const { onSave } = await open({
      kind: 'category',
      categoryId: 1,
      categoryName: 'Food & Groceries',
      limitMinor: 800050,
    });

    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();
    expect(screen.getByText('Food & Groceries')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('8,000.50');
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({ categoryId: 1, amountMinor: 800050 });
  });

  it('asks for a category when adding one, then saves the chosen category', async () => {
    const { onSave } = await open({ kind: 'newCategory', choices: [FOOD, TRANSPORT] });

    await typeLimit('3000');
    await press('Save');
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    expect(onSave).not.toHaveBeenCalled();

    await press('Transportation');
    expect(screen.getByRole('button', { name: 'Transportation' })).toBeSelected();
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({ categoryId: 2, amountMinor: 300000 });
  });

  it.each([
    ['', 'Enter an amount.'],
    ['0', 'Amount must be more than Rs 0.'],
    ['100000000', "Amount can't be more than Rs 99,999,999.99."],
  ])(
    'shows the transaction message for %p and does not save (TC-BUD-12)',
    async (text, message) => {
      const { onSave } = await open({ kind: 'overall', limitMinor: null });

      await typeLimit(text);
      await press('Save');

      expect(screen.getByText(message)).toBeOnTheScreen();
      expect(onSave).not.toHaveBeenCalled();
    },
  );

  it('saves once even if Save is pressed twice quickly', async () => {
    let finish: () => void = () => {};
    const onSave = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await open({ kind: 'overall', limitMinor: 100000 }, { onSave });

    await act(async () => {
      const save = screen.getByRole('button', { name: 'Save' });
      await fireEvent.press(save);
      await fireEvent.press(save);
    });
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await act(async () => finish());

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('keeps the values and shows a banner when saving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSave = jest.fn().mockRejectedValue(new Error('disk I/O'));
    await open({ kind: 'overall', limitMinor: 100000 }, { onSave });

    await typeLimit('2500');
    await press('Save');

    expect(screen.getByText(BUDGET_SAVE_FAILED_MESSAGE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('2,500');
  });

  it('shows the service message for a known cause', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSave = jest.fn().mockRejectedValue(new BudgetError('CATEGORY_NOT_FOUND', 'gone'));
    await open({ kind: 'newCategory', choices: [FOOD] }, { onSave });

    await press('Food & Groceries');
    await typeLimit('100');
    await press('Save');

    expect(
      screen.getByText('This category no longer exists. Choose another one.'),
    ).toBeOnTheScreen();
  });

  it('removes only after confirmation; Cancel keeps the budget', async () => {
    const { onRemove } = await open({
      kind: 'category',
      categoryId: 1,
      categoryName: 'Food & Groceries',
      limitMinor: 800000,
    });

    await press('Remove budget');
    expect(screen.getByRole('header', { name: 'Remove this budget?' })).toBeOnTheScreen();
    expect(screen.getByText('Earlier months keep their budget.')).toBeOnTheScreen();
    await press('Cancel');
    expect(onRemove).not.toHaveBeenCalled();

    await press('Remove budget');
    await press('Remove');
    expect(onRemove).toHaveBeenCalledWith({ categoryId: 1 });
  });

  it('removes the overall budget with no category', async () => {
    const { onRemove } = await open({ kind: 'overall', limitMinor: 2000000 });

    await press('Remove budget');
    await press('Remove');

    expect(onRemove).toHaveBeenCalledWith({ categoryId: null });
  });

  it.each([
    [new Error('disk I/O'), BUDGET_REMOVE_FAILED_MESSAGE],
    [new BudgetError('BUDGET_NOT_FOUND', 'none'), 'This budget no longer exists.'],
  ])('shows a banner when removing fails (%p)', async (error, message) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onRemove = jest.fn().mockRejectedValue(error);
    await open({ kind: 'overall', limitMinor: 2000000 }, { onRemove });

    await press('Remove budget');
    await press('Remove');

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remove budget' })).toBeEnabled();
  });
});
