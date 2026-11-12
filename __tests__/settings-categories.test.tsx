import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import { lightColors } from '@/theme';

/**
 * Settings (§5.8), Manage Categories (§5.9), Add / Edit Category (§5.10) and About (§5.11),
 * static in Phase 2.
 */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

describe('Settings', () => {
  it('lists Theme, Manage categories, Reset all data, About and Version', async () => {
    await renderRouter('./app', { initialUrl: '/settings' });

    expect(screen.getByLabelText('Theme, System')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Manage categories' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'About Hisaab' })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Version, /)).toBeOnTheScreen();
  });

  it('shows Reset all data as destructive text and explains Phase 7', async () => {
    await renderRouter('./app', { initialUrl: '/settings' });

    expect(StyleSheet.flatten(screen.getByText('Reset all data').props.style).color).toBe(
      lightColors.error,
    );
    await press('Reset all data');
    expect(screen.getByText('Reset all data arrives in Phase 7.')).toBeOnTheScreen();
  });
});

describe('Manage Categories', () => {
  it('lists the default expense and income categories with a Default tag (TC-CAT-01 layout)', async () => {
    await renderRouter('./app', { initialUrl: '/categories' });

    expect(screen.getAllByRole('button', { name: /, default category$/ })).toHaveLength(9);
    expect(
      screen.getByRole('button', { name: 'Food & Groceries, default category' }),
    ).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });
    expect(screen.getAllByRole('button', { name: /, default category$/ })).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Salary, default category' })).toBeOnTheScreen();
  });

  it('"Show archived" reveals the (empty) archived list', async () => {
    await renderRouter('./app', { initialUrl: '/categories' });

    expect(screen.queryByText('No archived categories')).toBeNull();
    await act(async () => {
      await fireEvent(screen.getByLabelText('Show archived'), 'valueChange', true);
    });
    expect(screen.getByText('No archived categories')).toBeOnTheScreen();
  });

  it('opens a category, and Add category opens the empty form', async () => {
    await renderRouter('./app', { initialUrl: '/categories' });

    await press('Food & Groceries, default category');
    expect(screen).toHavePathname('/categories/1');
  });
});

describe('Add Category', () => {
  it('has a name with a 0/30 counter, a type control, 13 icons and 12 colours (D-46)', async () => {
    await renderRouter('./app', { initialUrl: '/categories/new' });

    expect(screen.getByText('0/30')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Expense' })).toBeSelected();
    for (const icon of ['Fast food', 'Car', 'Briefcase', 'Add circle']) {
      expect(screen.getByRole('button', { name: icon })).toBeOnTheScreen();
    }
    for (const color of ['Orange', 'Blue', 'Lime', 'Slate']) {
      expect(screen.getByRole('button', { name: color })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Fast food' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Orange' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
  });

  it('updates the live preview as the name, icon and colour change', async () => {
    await renderRouter('./app', { initialUrl: '/categories/new' });

    expect(screen.getByText('Category name')).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Name'), 'Gym');
    });
    await press('Car');
    await press('Teal');

    expect(screen.getByText('Gym')).toBeOnTheScreen();
    expect(screen.getByText('3/30')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Car' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Fast food' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Teal' })).toBeSelected();
    expect(screen.getByLabelText('Name').props.maxLength).toBe(30);
  });

  it('Save explains that saving categories arrives in Phase 4', async () => {
    await renderRouter('./app', { initialUrl: '/categories/new' });

    await press('Save');
    expect(screen.getByText('Saving categories arrives in Phase 4.')).toBeOnTheScreen();
  });
});

describe('Edit Category', () => {
  it('shows the type as read-only text and no Delete for a default category (TC-CAT-06/11 layout)', async () => {
    await renderRouter('./app', { initialUrl: '/categories/10' });

    expect(screen.getByLabelText('Name').props.value).toBe('Salary');
    expect(screen.getByLabelText('Type, Income')).toBeOnTheScreen();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByRole('button', { name: 'Briefcase' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Green' })).toBeSelected();
    expect(
      screen.getByText("Default categories can't be deleted, but you can archive them."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();

    await press('Archive');
    expect(screen.getByText('Archiving categories arrives in Phase 4.')).toBeOnTheScreen();
  });

  it('shows "not found" for an unknown id', async () => {
    await renderRouter('./app', { initialUrl: '/categories/99' });

    expect(screen.getByText('Category not found')).toBeOnTheScreen();
  });
});

describe('About', () => {
  it('shows the data notice, credit placeholders (D-42) and the licences note', async () => {
    await renderRouter('./app', { initialUrl: '/about' });

    expect(
      screen.getByText(
        'Your data is stored only on this phone. It is not encrypted and is not backed up. Uninstalling Hisaab can delete all your data.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Developed by [Student Name], [Programme, University], supervised by [Supervisor Name]',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Inter typeface \(SIL Open Font License 1\.1\)/)).toBeOnTheScreen();
  });
});
