import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import { setBudget } from '@/features/budgets/services/budgetService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { addMonths, formatMonthKey, monthKey, monthKeyRange, todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Home month navigation and selected-month figures (FR-DSH-08, FR-DSH-09, D-100). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const THIS_MONTH = monthKey(new Date());
const LAST_MONTH = addMonths(THIS_MONTH, -1);
const TWO_MONTHS_AGO = addMonths(THIS_MONTH, -2);
const THREE_MONTHS_AGO = addMonths(THIS_MONTH, -3);

let db: DbClient;

async function id(name: string) {
  return (await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]))
    ?.id;
}

/**
 * Salary Rs 50,000 two months ago, Rs 1,000 food last month, Rs 250 food today. Balances: this
 * month Rs 48,750 (all time); end of last month Rs 49,000; end of three months ago Rs 0.
 */
async function seed() {
  await createTransaction(db, {
    type: 'income',
    amountMinor: 5000000,
    categoryId: await id('Salary'),
    date: monthKeyRange(TWO_MONTHS_AGO).start,
    note: null,
  });
  await createTransaction(db, {
    type: 'expense',
    amountMinor: 100000,
    categoryId: await id('Food & Groceries'),
    date: monthKeyRange(LAST_MONTH).start,
    note: 'Last month groceries',
  });
  await createTransaction(db, {
    type: 'expense',
    amountMinor: 25000,
    categoryId: await id('Food & Groceries'),
    date: todayKey(),
    note: 'Lunch today',
  });
}

async function openHome(extra: () => Promise<unknown> = async () => {}) {
  await renderApp({
    initialUrl: '/',
    setup: async (client) => {
      db = client;
      await seed();
      await extra();
    },
  });
  await screen.findByLabelText(/^Available balance/);
}

const press = async (name: string) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

describe('Home month navigation', () => {
  it('opens on the current month, with no later month to go to', async () => {
    await openHome();

    expect(screen.getByRole('header', { name: formatMonthKey(THIS_MONTH) })).toBeOnTheScreen();
    expect(screen.getByText('This month')).toBeOnTheScreen();
    expect(screen.getByLabelText('Available balance, 48,750 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 250 rupees')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Back to this month' })).toBeNull();
  });

  it("shows the previous month's figures and its end-of-month balance", async () => {
    await openHome();

    await press('Previous month');

    const label = formatMonthKey(LAST_MONTH);
    expect(screen.getByRole('header', { name: label })).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(`Balance at end of ${label}, 49,000 rupees`),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 0 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 1,000 rupees')).toBeOnTheScreen();
    expect(screen.getByText(`Latest in ${label}`)).toBeOnTheScreen();
    expect(screen.getByText('Last month groceries')).toBeOnTheScreen();
    expect(screen.queryByText('Lunch today')).toBeNull();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });

  it('moves forward again and returns to this month', async () => {
    await openHome();

    await press('Previous month');
    await press('Previous month');
    expect(
      await screen.findByLabelText(
        `Balance at end of ${formatMonthKey(TWO_MONTHS_AGO)}, 50,000 rupees`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 50,000 rupees')).toBeOnTheScreen();

    await press('Next month');
    expect(
      await screen.findByLabelText(
        `Balance at end of ${formatMonthKey(LAST_MONTH)}, 49,000 rupees`,
      ),
    ).toBeOnTheScreen();

    await press('Back to this month');
    expect(await screen.findByLabelText('Available balance, 48,750 rupees')).toBeOnTheScreen();
    expect(screen.getByText('Recent transactions')).toBeOnTheScreen();
    expect(screen.getByText('Lunch today')).toBeOnTheScreen();
  });

  it('shows an empty past month with zero figures', async () => {
    await openHome();

    await press('Previous month');
    await press('Previous month');
    await press('Previous month');

    const label = formatMonthKey(THREE_MONTHS_AGO);
    expect(await screen.findByText(`No transactions in ${label}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Balance at end of ${label}, 0 rupees`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 0 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 0 rupees')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all' })).toBeNull();
    // The first-transaction tip is only for an app with no transactions at all.
    expect(screen.queryByText('No transactions yet')).toBeNull();
  });

  it("shows a past month's budget read-only, and says when none was set", async () => {
    await openHome(() => setBudget(db, { categoryId: null, amountMinor: 400000 }));

    // Set this month, so it applies from now on but not to earlier months (FR-BUD-04).
    expect(screen.getByRole('button', { name: /^Monthly budget/ })).toBeOnTheScreen();

    await press('Previous month');
    expect(await screen.findByText('No monthly budget')).toBeOnTheScreen();
    expect(screen.getByText(`None was set for ${formatMonthKey(LAST_MONTH)}.`)).toBeOnTheScreen();
    expect(screen.queryByText('Set a monthly budget')).toBeNull();
  });
});

/** A one-finger touch history as React Native's responder system passes it (PanResponder input). */
function touchHistory(
  time: number,
  start: [number, number],
  current: [number, number],
  previous: [number, number],
) {
  return {
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: time,
    touchBank: [
      {
        touchActive: true,
        startPageX: start[0],
        startPageY: start[1],
        startTimeStamp: 1,
        currentPageX: current[0],
        currentPageY: current[1],
        currentTimeStamp: time,
        previousPageX: previous[0],
        previousPageY: previous[1],
        previousTimeStamp: time - 1,
      },
    ],
  };
}

type ResponderHandler =
  ((event: { touchHistory: ReturnType<typeof touchHistory> }) => unknown) | undefined;

/**
 * Drags one finger across the Home content by `dx` and lifts it, in the order the responder
 * system calls the swipe area's handlers on the phone: the first sideways move is offered to the
 * capture handler, which claims it; then grant, further moves and release. (`fireEvent` skips
 * responder events here, because the area deliberately does not claim taps.)
 */
async function swipe(dx: number) {
  const handlers = screen.getByTestId('home-month-swipe').props as Record<string, ResponderHandler>;
  const start: [number, number] = [200, 400];
  const claimed: [number, number] = [200 + Math.sign(dx) * 20, 401];
  const end: [number, number] = [claimed[0] + dx, 404];
  await act(async () => {
    const claims = handlers.onMoveShouldSetResponderCapture?.({
      touchHistory: touchHistory(2, start, claimed, start),
    });
    if (claims !== true) return;
    handlers.onResponderGrant?.({ touchHistory: touchHistory(2, start, claimed, start) });
    handlers.onResponderMove?.({ touchHistory: touchHistory(3, start, end, claimed) });
    handlers.onResponderRelease?.({ touchHistory: touchHistory(4, start, end, end) });
  });
}

describe('Home month swipe', () => {
  it('a swipe to the right shows the previous month, to the left the next one', async () => {
    await openHome();

    await swipe(120);
    expect(
      await screen.findByLabelText(
        `Balance at end of ${formatMonthKey(LAST_MONTH)}, 49,000 rupees`,
      ),
    ).toBeOnTheScreen();

    await swipe(-120);
    expect(await screen.findByLabelText('Available balance, 48,750 rupees')).toBeOnTheScreen();
  });

  it('a swipe to the left in the current month does nothing (no future months)', async () => {
    await openHome();

    await swipe(-120);

    expect(screen.getByRole('header', { name: formatMonthKey(THIS_MONTH) })).toBeOnTheScreen();
    expect(screen.getByLabelText('Available balance, 48,750 rupees')).toBeOnTheScreen();
  });

  it('a short drag does not change month', async () => {
    await openHome();

    await swipe(30);

    expect(screen.getByRole('header', { name: formatMonthKey(THIS_MONTH) })).toBeOnTheScreen();
  });
});
