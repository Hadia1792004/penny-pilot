import { act, fireEvent, screen } from 'expo-router/testing-library';
import { StyleSheet, useColorScheme } from 'react-native';

import type { DbClient } from '@/db/client';
import { setSetting } from '@/db/repositories/settingsRepository';
import * as settingsService from '@/features/settings/services/settingsService';
import { darkColors, lightColors } from '@/theme';
import { renderApp } from '@/test/renderApp';

/**
 * Theme selection (FR-SET-01, UI_UX_AND_BRANDING.md §5.8, D-91) on a real test database:
 * TC-SET-01 and TC-SET-02 (automated parts).
 */

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const mockColorScheme = jest.mocked(useColorScheme);

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

let db: DbClient;

const colorOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;

const press = async (role: 'button' | 'radio', name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole(role, { name }));
  });
};

/** Opens Settings with the stored theme `stored` (none = the seeded `system`). */
async function openSettings(stored?: string) {
  await renderApp({
    initialUrl: '/settings',
    setup: async (client) => {
      db = client;
      if (stored !== undefined) await setSetting(client, 'theme', stored, '2026-11-16T10:00:00Z');
    },
  });
}

const storedTheme = async () =>
  (await db.getFirst<{ value: string }>("SELECT value FROM settings WHERE key = 'theme'"))?.value;

afterEach(() => {
  jest.restoreAllMocks();
  mockColorScheme.mockReturnValue('light');
});

describe('Theme selection', () => {
  it('shows System by default and opens the theme sheet', async () => {
    await openSettings();

    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
    await press('button', 'Theme, System');

    expect(screen.getByRole('radio', { name: 'System, Follows your phone' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });

  it('choosing Dark applies it at once and saves it (TC-SET-01)', async () => {
    await openSettings();

    await press('button', 'Theme, System');
    await press('radio', 'Dark');

    expect(screen.queryByRole('radio', { name: 'Dark' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Theme, Dark' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(darkColors.textSecondary);
    await expect(storedTheme()).resolves.toBe('dark');
  });

  it('opens in the saved Dark theme on the next start, while the phone is light (TC-SET-01)', async () => {
    await openSettings('dark');

    expect(screen.getByRole('button', { name: 'Theme, Dark' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(darkColors.textSecondary);
  });

  it('a saved Light theme ignores a dark phone', async () => {
    mockColorScheme.mockReturnValue('dark');
    await openSettings('light');

    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
  });

  it('System follows the phone (TC-SET-02)', async () => {
    mockColorScheme.mockReturnValue('dark');
    await openSettings('system');

    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(darkColors.textSecondary);
  });

  it('going back to System saves it and follows the phone again', async () => {
    await openSettings('dark');

    await press('button', 'Theme, Dark');
    await press('radio', 'System, Follows your phone');

    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
    await expect(storedTheme()).resolves.toBe('system');
  });

  it('treats an invalid stored value as System', async () => {
    await openSettings('sepia');

    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
  });

  it('opens with System when the setting cannot be read', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(settingsService, 'getThemeSetting').mockRejectedValueOnce(new Error('disk I/O'));
    await openSettings('dark');

    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
  });

  it('keeps the previous theme and shows a toast when saving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(settingsService, 'saveThemeSetting').mockRejectedValueOnce(new Error('disk I/O'));
    await openSettings();

    await press('button', 'Theme, System');
    await press('radio', 'Dark');

    expect(screen.getByText("Couldn't save your theme. Try again.")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
    expect(colorOf('Appearance')).toBe(lightColors.textSecondary);
    await expect(storedTheme()).resolves.toBe('system');
  });

  it('choosing the current option saves nothing', async () => {
    const save = jest.spyOn(settingsService, 'saveThemeSetting');
    await openSettings();

    await press('button', 'Theme, System');
    await press('radio', 'System, Follows your phone');

    expect(save).not.toHaveBeenCalled();
  });

  it('Android Back closes the sheet without changing the theme (§4.1)', async () => {
    await openSettings();
    await press('button', 'Theme, System');

    const modal = screen.root
      ?.queryAll(
        (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
      )
      .at(-1);
    if (!modal) throw new Error('No open modal');
    await act(async () => {
      await fireEvent(modal, 'requestClose');
    });

    expect(screen.queryByRole('radio', { name: 'Dark' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
    await expect(storedTheme()).resolves.toBe('system');
  });
});
