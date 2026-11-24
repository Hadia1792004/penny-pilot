import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import * as shareFile from '@/features/settings/services/shareFile';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { CSV_BOM } from '@/lib/csv';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/**
 * Export CSV from Settings (FR-SET-05, UI_UX_AND_BRANDING.md §5.8, D-94) on a test database in
 * memory. Writing the file and the Android share sheet are native, so `shareTextFile` is
 * replaced here; it is tested on its own and on the phone (P7-05, TC-SET-09).
 */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

/** One expense today whose note would be a formula in a spreadsheet. */
async function addExpense(client: DbClient) {
  const food = await client.getFirst<{ id: number }>(
    "SELECT id FROM categories WHERE default_key = 'food_groceries'",
  );
  await createTransaction(client, {
    type: 'expense',
    amountMinor: 125050,
    categoryId: food?.id ?? 0,
    date: todayKey(),
    note: '=1+1',
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Export CSV', () => {
  it('sits in Data between Manage categories and Reset all data (§5.8)', async () => {
    await renderApp({ initialUrl: '/settings' });

    const labels = screen
      .getAllByRole('button')
      .map((button) => button.props.accessibilityLabel)
      .filter((label) =>
        ['Manage categories', 'Export CSV', 'Reset all data'].includes(String(label)),
      );
    expect(labels).toEqual(['Manage categories', 'Export CSV', 'Reset all data']);
  });

  it('shares the transactions as penny-pilot-transactions-<today>.csv (TC-SET-09)', async () => {
    const share = jest.spyOn(shareFile, 'shareTextFile').mockResolvedValue();
    await renderApp({ initialUrl: '/settings', setup: addExpense });

    await press('Export CSV');

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(
      `penny-pilot-transactions-${todayKey()}.csv`,
      `${CSV_BOM}Date,Type,Category,Amount (Rs),Note\r\n` +
        `${todayKey()},Expense,Food & Groceries,1250.50,'=1+1\r\n`,
      'text/csv',
      'Export transactions',
    );
    expect(screen.queryByText(/Couldn't export/)).toBeNull();
  });

  it('says so and shares nothing when there are no transactions', async () => {
    const share = jest.spyOn(shareFile, 'shareTextFile');
    await renderApp({ initialUrl: '/settings' });

    await press('Export CSV');

    expect(screen.getByText('No transactions to export.')).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
  });

  it('shows a toast when the phone cannot share', async () => {
    jest
      .spyOn(shareFile, 'shareTextFile')
      .mockRejectedValueOnce(new shareFile.ShareUnavailableError());
    await renderApp({ initialUrl: '/settings', setup: addExpense });

    await press('Export CSV');

    expect(screen.getByText("Sharing isn't available on this phone.")).toBeOnTheScreen();
  });

  it('shows a toast when writing the file fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(shareFile, 'shareTextFile').mockRejectedValueOnce(new Error('disk full'));
    await renderApp({ initialUrl: '/settings', setup: addExpense });

    await press('Export CSV');

    expect(screen.getByText("Couldn't export your transactions. Try again.")).toBeOnTheScreen();
  });

  it('shows that it is busy and does not start a second export', async () => {
    let finish: () => void = () => {};
    const sharing = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const share = jest.spyOn(shareFile, 'shareTextFile').mockReturnValueOnce(sharing);
    await renderApp({ initialUrl: '/settings', setup: addExpense });

    await press('Export CSV');
    expect(screen.getByRole('button', { name: 'Export CSV, Exporting…' })).toBeOnTheScreen();
    await press('Export CSV, Exporting…');

    await act(async () => {
      finish();
      await sharing;
    });
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeOnTheScreen();
    expect(share).toHaveBeenCalledTimes(1);
  });
});

describe('Export JSON (FR-SET-05, D-116)', () => {
  it('sits right after Export CSV', async () => {
    await renderApp({ initialUrl: '/settings' });

    const labels = screen
      .getAllByRole('button')
      .map((button) => String(button.props.accessibilityLabel))
      .filter((label) => label.startsWith('Export'));
    expect(labels).toEqual(['Export CSV', 'Export JSON']);
  });

  it('shares all data as penny-pilot-data-<today>.json, even with no transactions', async () => {
    const share = jest.spyOn(shareFile, 'shareTextFile').mockResolvedValue();
    await renderApp({ initialUrl: '/settings', setup: addExpense });

    await press('Export JSON');

    expect(share).toHaveBeenCalledTimes(1);
    const [name, text, mimeType, title] = share.mock.calls[0] ?? [];
    expect(name).toBe(`penny-pilot-data-${todayKey()}.json`);
    expect(mimeType).toBe('application/json');
    expect(title).toBe('Export data');
    const data = JSON.parse(String(text)) as {
      format: string;
      categories: unknown[];
      transactions: { amountMinor: number; note: string }[];
    };
    expect(data.format).toBe('hisaab-export');
    expect(data.categories).toHaveLength(13);
    expect(data.transactions).toEqual([
      expect.objectContaining({ amountMinor: 125050, note: '=1+1' }),
    ]);
  });

  it('says so when sharing is not available, and when the export fails', async () => {
    jest
      .spyOn(shareFile, 'shareTextFile')
      .mockRejectedValueOnce(new shareFile.ShareUnavailableError())
      .mockRejectedValueOnce(new Error('disk full'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderApp({ initialUrl: '/settings' });

    await press('Export JSON');
    expect(screen.getByText("Sharing isn't available on this phone.")).toBeOnTheScreen();
    await press('Export JSON');
    expect(await screen.findByText("Couldn't export your data. Try again.")).toBeOnTheScreen();
  });
});
