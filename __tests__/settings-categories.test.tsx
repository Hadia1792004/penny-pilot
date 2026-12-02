import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Linking, StyleSheet } from 'react-native';

import type { DbClient } from '@/db/client';
import * as budgetService from '@/features/budgets/services/budgetService';
import * as categoryService from '@/features/categories/services/categoryService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { addMonths, formatMonthKey, monthKey, todayKey } from '@/lib/dates';
import { lightColors } from '@/theme';
import { renderApp } from '@/test/renderApp';

/**
 * Settings (§5.8), Manage Categories (§5.9), Add / Edit Category (§5.10, FR-CAT-02–06, TC-CAT)
 * on a real database, and About (§5.11).
 */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const changeName = async (text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText('Name'), text);
  });
};

let db: DbClient;

/** Adds a custom expense category "Gym" through the service and returns its id. */
const addGym = (client: DbClient) =>
  categoryService.createCategory(client, {
    name: 'Gym',
    type: 'expense',
    icon: 'home-outline',
    color: 'cat.teal',
  });

/** Opens Manage Categories after `seed`, so Back from a form returns to the list. */
async function openList(seed: (client: DbClient) => Promise<unknown> = async () => {}) {
  await renderApp({
    initialUrl: '/categories',
    setup: async (client) => {
      db = client;
      await seed(client);
    },
  });
  await screen.findByRole('button', { name: 'Food & Groceries, default category' });
}

/** Opens a category from the list by its row label. */
async function openCategory(label: string) {
  await press(label);
  await screen.findByText('Preview');
}

const showArchived = async () => {
  await act(async () => {
    await fireEvent(screen.getByLabelText('Show archived'), 'valueChange', true);
  });
};

/** Presses the confirming button of the open dialog: the last button with this name. */
async function confirmDialog(name: string) {
  const confirm = screen.getAllByRole('button', { name }).at(-1);
  if (!confirm) throw new Error(`No ${name} button in the dialog`);
  await act(async () => {
    await fireEvent.press(confirm);
  });
}

/** Presses Archive, checks the confirmation (D-64) and confirms it. */
async function archiveWithConfirmation(categoryName: string) {
  await press('Archive');
  expect(screen.getByText(`Archive '${categoryName}'?`)).toBeOnTheScreen();
  expect(
    screen.getByText(
      "It won't be offered for new transactions. Past transactions keep it, and you can restore it any time.",
    ),
  ).toBeOnTheScreen();
  await confirmDialog('Archive');
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Settings', () => {
  it('lists Theme, Manage categories, Reset all data, About and Version', async () => {
    await renderApp({ initialUrl: '/settings' });

    expect(screen.getByLabelText('Theme, System')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Manage categories' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'About Penny-Pilot' })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Version, /)).toBeOnTheScreen();
  });

  it('shows Reset all data as destructive text that asks for confirmation first', async () => {
    await renderApp({ initialUrl: '/settings' });

    expect(StyleSheet.flatten(screen.getByText('Reset all data').props.style).color).toBe(
      lightColors.error,
    );
    await press('Reset all data');
    // The full flow is tested in settings-reset.test.tsx.
    expect(screen.getByText('Reset all data?')).toBeOnTheScreen();
  });
});

describe('Manage Categories', () => {
  it('lists the 9 expense and 4 income defaults with a Default tag (TC-CAT-01)', async () => {
    await openList();

    expect(screen.getAllByRole('button', { name: /, default category$/ })).toHaveLength(9);

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });
    await screen.findByRole('button', { name: 'Salary, default category' });
    expect(screen.getAllByRole('button', { name: /, default category$/ })).toHaveLength(4);
  });

  it('shows custom categories after the defaults, without the Default tag', async () => {
    await openList(addGym);

    const labels = screen
      .getAllByRole('button', { name: /, default category$|^Gym$/ })
      .map((row) => row.props.accessibilityLabel);
    expect(labels).toHaveLength(10);
    expect(labels.at(-1)).toBe('Gym');
  });

  it('"Show archived" reveals archived categories, or "No archived categories"', async () => {
    await openList(async (client) => {
      await client.run("UPDATE categories SET is_archived = 1 WHERE name = 'Shopping'");
    });

    expect(screen.queryByRole('button', { name: 'Shopping, default category' })).toBeNull();
    await showArchived();
    expect(
      await screen.findByRole('button', { name: 'Shopping, default category' }),
    ).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });
    expect(await screen.findByText('No archived categories')).toBeOnTheScreen();
  });

  it('shows Try again when the list cannot be loaded, and recovers', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(categoryService, 'listCategories').mockRejectedValueOnce(new Error('disk I/O'));
    await renderApp({ initialUrl: '/categories' });

    expect(await screen.findByText("Couldn't load your categories.")).toBeOnTheScreen();
    await press('Try again');
    expect(
      await screen.findByRole('button', { name: 'Food & Groceries, default category' }),
    ).toBeOnTheScreen();
  });

  it('opens a category by its database id', async () => {
    await openList();

    await openCategory('Food & Groceries, default category');
    expect(screen).toHavePathname('/categories/1');
  });
});

describe('Add Category', () => {
  it('has a name with a 0/30 counter, a type control, 24 icons and 12 colours (D-60)', async () => {
    await renderApp({ initialUrl: '/categories/new' });

    expect(screen.getByText('0/30')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Expense' })).toBeSelected();
    for (const icon of ['Fast food', 'Car', 'Briefcase', 'Add circle', 'Home', 'Trending up']) {
      expect(screen.getByRole('button', { name: icon })).toBeOnTheScreen();
    }
    for (const color of ['Orange', 'Blue', 'Lime', 'Slate']) {
      expect(screen.getByRole('button', { name: color })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Fast food' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Orange' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('updates the live preview as the name, icon and colour change', async () => {
    await renderApp({ initialUrl: '/categories/new' });

    expect(screen.getByText('Category name')).toBeOnTheScreen();
    await changeName('Gym');
    await press('Car');
    await press('Teal');

    expect(screen.getByText('Gym')).toBeOnTheScreen();
    expect(screen.getByText('3/30')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Car' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Fast food' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Teal' })).toBeSelected();
    expect(screen.getByLabelText('Name').props.maxLength).toBe(30);
  });

  it('saves a new income category; it appears in the list (TC-CAT-02, TC-CAT-04)', async () => {
    await openList();
    await press('Add category');
    await screen.findByText('Preview');

    await changeName('  Food & Groceries  ');
    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });
    await press('Home');
    await press('Save');

    expect(await screen.findByText('Category added')).toBeOnTheScreen();
    expect(screen).toHavePathname('/categories');
    const saved = await db.getFirst<{ name: string; type: string; icon: string }>(
      "SELECT name, type, icon FROM categories WHERE type = 'income' AND is_default = 0",
    );
    // Trimmed (TC-CAT-05); the same name as an expense default is allowed for income.
    expect(saved).toEqual({ name: 'Food & Groceries', type: 'income', icon: 'home-outline' });
  });

  it('shows the §5.10 name messages (TC-CAT-05)', async () => {
    await renderApp({ initialUrl: '/categories/new' });

    await press('Save');
    expect(await screen.findByText('Enter a name.')).toBeOnTheScreen();

    await changeName('   ');
    await press('Save');
    expect(await screen.findByText('Enter a name.')).toBeOnTheScreen();
  });

  it('rejects a duplicate of the same type ignoring case (TC-CAT-03)', async () => {
    await renderApp({ initialUrl: '/categories/new' });

    await changeName('food & GROCERIES');
    await press('Save');

    expect(
      await screen.findByText("You already have an expense category called 'Food & Groceries'."),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/categories/new');
  });

  it('says when the duplicate is archived (D-63)', async () => {
    await renderApp({
      initialUrl: '/categories/new',
      setup: async (client) => {
        await client.run("UPDATE categories SET is_archived = 1 WHERE name = 'Shopping'");
      },
    });

    await changeName('shopping');
    await press('Save');

    expect(
      await screen.findByText(
        "You already have an archived category called 'Shopping'. Restore it instead?",
      ),
    ).toBeOnTheScreen();
  });

  it('keeps the entry and shows a banner when saving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(categoryService, 'createCategory').mockRejectedValueOnce(new Error('disk I/O'));
    await renderApp({ initialUrl: '/categories/new' });

    await changeName('Gym');
    await press('Save');

    expect(
      await screen.findByText("Couldn't save. Your entry is still here — try again."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.value).toBe('Gym');
  });
});

describe('Edit Category', () => {
  it('shows the type as read-only and no Delete for a default category (TC-CAT-06, 11)', async () => {
    await openList();
    await openCategory('Food & Groceries, default category');

    expect(screen.getByLabelText('Name').props.value).toBe('Food & Groceries');
    expect(screen.getByLabelText('Type, Expense')).toBeOnTheScreen();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByRole('button', { name: 'Fast food' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Orange' })).toBeSelected();
    expect(
      screen.getByText("Default categories can't be deleted, but you can archive them."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('saves a new name, icon and colour (FR-CAT-04)', async () => {
    await openList();
    await openCategory('Food & Groceries, default category');

    await changeName('Groceries');
    await press('Cart');
    await press('Save');

    expect(await screen.findByText('Category saved')).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', { name: 'Groceries, default category' }),
    ).toBeOnTheScreen();
    const row = await db.getFirst<{ icon: string }>('SELECT icon FROM categories WHERE id = 1');
    expect(row?.icon).toBe('cart-outline');
  });

  it('archives a category after confirmation; it leaves the active list (TC-CAT-07)', async () => {
    await openList();
    await openCategory('Shopping, default category');

    await archiveWithConfirmation('Shopping');

    expect(await screen.findByText('Category archived')).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Shopping, default category' })).toBeNull(),
    );
    const row = await db.getFirst<{ is_archived: number }>(
      "SELECT is_archived FROM categories WHERE name = 'Shopping'",
    );
    expect(row?.is_archived).toBe(1);
  });

  it('restores an archived category (TC-CAT-08)', async () => {
    await openList(async (client) => {
      const id = await addGym(client);
      await categoryService.archiveCategory(client, id);
    });
    await showArchived();
    await screen.findByRole('button', { name: 'Gym' });
    await openCategory('Gym');

    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
    await press('Restore');

    expect(await screen.findByText('Category restored')).toBeOnTheScreen();
    const row = await db.getFirst<{ is_archived: number }>(
      "SELECT is_archived FROM categories WHERE name = 'Gym'",
    );
    expect(row?.is_archived).toBe(0);
  });

  it('deletes an unused custom category after confirmation (TC-CAT-09)', async () => {
    await openList(addGym);
    await openCategory('Gym');

    await press('Delete');
    expect(screen.getByText("Delete 'Gym'?")).toBeOnTheScreen();
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    // The dialog's Delete is the last one; the form's own Delete button is behind it.
    await confirmDialog('Delete');

    expect(await screen.findByText('Category deleted')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Gym' })).toBeNull());
    await expect(db.getFirst("SELECT id FROM categories WHERE name = 'Gym'")).resolves.toBeNull();
  });

  it('does not delete a category that got a transaction while the form was open', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await openList(addGym);
    await openCategory('Gym');
    const gym = await db.getFirst<{ id: number }>("SELECT id FROM categories WHERE name = 'Gym'");
    await createTransaction(db, {
      type: 'expense',
      amountMinor: 50000,
      categoryId: gym?.id,
      date: todayKey(),
      note: null,
    });

    await press('Delete');
    await confirmDialog('Delete');

    expect(
      await screen.findByText('Used by 1 transaction — archive it instead.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Preview')).toBeOnTheScreen();
    await expect(
      db.getFirst("SELECT id FROM categories WHERE name = 'Gym'"),
    ).resolves.not.toBeNull();
  });

  it('shows a toast and stays on the form when archiving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(categoryService, 'archiveCategory').mockRejectedValueOnce(new Error('disk I/O'));
    await openList();
    await openCategory('Shopping, default category');

    await archiveWithConfirmation('Shopping');

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeOnTheScreen();
    expect(screen.getByText('Preview')).toBeOnTheScreen();
  });

  it('Cancel in the archive confirmation keeps the category active', async () => {
    const archive = jest.spyOn(categoryService, 'archiveCategory');
    await openList();
    await openCategory('Shopping, default category');

    await press('Archive');
    await press('Cancel');

    expect(screen.queryByText("Archive 'Shopping'?")).toBeNull();
    expect(screen.getByText('Preview')).toBeOnTheScreen();
    expect(archive).not.toHaveBeenCalled();
  });

  it('Android Back closes the archive confirmation without archiving (§4.1)', async () => {
    const archive = jest.spyOn(categoryService, 'archiveCategory');
    await openList();
    await openCategory('Shopping, default category');

    await press('Archive');
    // Android Back calls the open Modal's onRequestClose.
    const dialog = screen.root
      ?.queryAll(
        (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
      )
      .at(-1);
    if (!dialog) throw new Error('No open dialog');
    await act(async () => {
      await fireEvent(dialog, 'requestClose');
    });

    expect(screen.queryByText("Archive 'Shopping'?")).toBeNull();
    expect(screen.getByText('Preview')).toBeOnTheScreen();
    expect(archive).not.toHaveBeenCalled();
  });

  it('Cancel keeps the category', async () => {
    await openList(addGym);
    await openCategory('Gym');

    await press('Delete');
    await press('Cancel');

    // Still on the form.
    expect(screen.getByText('Preview')).toBeOnTheScreen();
    expect(screen.queryByText("Delete 'Gym'?")).toBeNull();
    await expect(
      db.getFirst("SELECT id FROM categories WHERE name = 'Gym'"),
    ).resolves.not.toBeNull();
  });

  it('offers no Delete for a used custom category and says why (TC-CAT-10)', async () => {
    await openList(async (client) => {
      const id = await addGym(client);
      await createTransaction(client, {
        type: 'expense',
        amountMinor: 50000,
        categoryId: id,
        date: todayKey(),
        note: null,
      });
    });
    await openCategory('Gym');

    expect(screen.getByText('Used by 1 transaction — archive it instead.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('offers no Delete for a category with budget history (TC-CAT-13, D-53)', async () => {
    await openList(async (client) => {
      const id = await addGym(client);
      await client.run(
        `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
         VALUES (?, '2026-09', 500000, 'x', 'x')`,
        [id],
      );
    });
    await openCategory('Gym');

    expect(screen.getByText('Has budget history — archive it instead.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('shows "not found" for an unknown id', async () => {
    await renderApp({ initialUrl: '/categories/99' });

    expect(await screen.findByText('Category not found')).toBeOnTheScreen();
  });
});

describe('About', () => {
  it('shows the data notice, the confirmed credits (D-42) and the licences note', async () => {
    await renderApp({ initialUrl: '/about' });

    expect(
      screen.getByText(
        'Your data is stored on this phone. Your email and password are handled by Firebase Authentication (Google). After you verify your email, your categories, transactions and budgets are also stored in Cloud Firestore, in the nam5 multi-region (United States — Central). They come back when you log in again. The copy on this phone is not encrypted. Without an account, uninstalling Penny-Pilot deletes all your data.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Developed by Hadia Hassan, Computer Engineering Technology, International Islamic University Islamabad',
      ),
    ).toBeOnTheScreen();
    // No supervisor line and no placeholder remains.
    expect(screen.queryByText(/supervis/i)).toBeNull();
    expect(screen.queryByText(/\[.*\]/)).toBeNull();
    expect(screen.getByText(/Inter typeface \(SIL Open Font License 1\.1\)/)).toBeOnTheScreen();
  });

  describe('Privacy policy link (D-138)', () => {
    const PRIVACY_NAME = 'Privacy policy, Opens in your browser';

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('opens the published privacy policy in the browser', async () => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      await renderApp({ initialUrl: '/about' });

      await press(PRIVACY_NAME);

      expect(openURL).toHaveBeenCalledTimes(1);
      expect(openURL).toHaveBeenCalledWith(
        'https://hadia1792004.github.io/pennypilot-legal/privacy.html',
      );
      expect(screen.queryByText("Couldn't open the privacy policy.")).toBeNull();
    });

    it('shows a toast, not an error, when no browser can open it', async () => {
      jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No activity found'));
      await renderApp({ initialUrl: '/about' });

      await press(PRIVACY_NAME);

      expect(await screen.findByText("Couldn't open the privacy policy.")).toBeOnTheScreen();
      expect(screen.queryByText(/No activity found/)).toBeNull();
    });
  });
});

describe('Archiving a category with an active budget (FR-CAT-07, TC-CAT-12, D-83)', () => {
  const PREVIOUS = addMonths(monthKey(new Date()), -1);
  const BUDGET_MESSAGE =
    "Archiving 'Shopping' will also end its monthly budget from this month. Continue?";

  /** A Shopping budget of Rs 4,000 set last month, so it is in effect this month. */
  const shoppingBudget = async (client: DbClient) => {
    const row = await client.getFirst<{ id: number }>(
      "SELECT id FROM categories WHERE name = 'Shopping'",
    );
    await budgetService.setBudget(
      client,
      { categoryId: row?.id ?? 0, amountMinor: 400000 },
      { now: new Date().toISOString(), month: PREVIOUS },
    );
  };

  it('says the budget ends too; archiving ends it this month and keeps last month', async () => {
    await openList(shoppingBudget);
    await openCategory('Shopping, default category');

    await press('Archive');
    expect(screen.getByText("Archive 'Shopping'?")).toBeOnTheScreen();
    expect(screen.getByText(BUDGET_MESSAGE)).toBeOnTheScreen();
    await confirmDialog('Archive');

    expect(await screen.findByText('Category archived')).toBeOnTheScreen();

    await act(async () => {
      router.navigate('/budgets');
    });
    expect(await screen.findByText('No budgets yet')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Shopping budget, / })).toBeNull();

    await press('Previous month');
    expect(await screen.findByRole('header', { name: formatMonthKey(PREVIOUS) })).toBeTruthy();
    expect(
      await screen.findByLabelText('Shopping budget, 0 rupees of 4,000 rupees, On track'),
    ).toBeOnTheScreen();
  });

  it('Cancel and Android Back archive nothing and keep the budget', async () => {
    const archive = jest.spyOn(categoryService, 'archiveCategory');
    await openList(shoppingBudget);
    await openCategory('Shopping, default category');

    await press('Archive');
    await press('Cancel');
    expect(screen.queryByText(BUDGET_MESSAGE)).toBeNull();

    await press('Archive');
    const dialog = screen.root
      ?.queryAll(
        (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
      )
      .at(-1);
    if (!dialog) throw new Error('No open dialog');
    await act(async () => {
      await fireEvent(dialog, 'requestClose');
    });

    expect(screen.queryByText(BUDGET_MESSAGE)).toBeNull();
    expect(archive).not.toHaveBeenCalled();
    const shopping = await db.getFirst<{ id: number }>(
      "SELECT id FROM categories WHERE name = 'Shopping'",
    );
    await expect(categoryService.hasActiveBudget(db, shopping?.id ?? 0)).resolves.toBe(true);
  });
});
