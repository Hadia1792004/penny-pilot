import { act, render, renderHook, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { AppText } from '@/components/ui';
import { ThemeProvider } from '@/theme';

import { DataVersionProvider, useDataVersion } from './DataVersionProvider';

/** Data version (APP_ARCHITECTURE.md §5.1). */

let onChange: (state: string) => void = () => {};
const remove = jest.fn();

beforeEach(() => {
  remove.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onChange = listener as (state: string) => void;
    return { remove };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function Version() {
  const { version } = useDataVersion();
  return <AppText>{`version ${version}`}</AppText>;
}

describe('DataVersionProvider', () => {
  it('starts at 0 and bump increases it by one', async () => {
    const { result } = await renderHook(() => useDataVersion(), { wrapper: DataVersionProvider });

    expect(result.current.version).toBe(0);
    await act(async () => result.current.bump());
    await act(async () => result.current.bump());
    expect(result.current.version).toBe(2);
  });

  it('increases when the app comes back to the foreground, not on other changes', async () => {
    await render(
      <ThemeProvider>
        <DataVersionProvider>
          <Version />
        </DataVersionProvider>
      </ThemeProvider>,
    );

    await act(async () => onChange('inactive'));
    await act(async () => onChange('background'));
    expect(screen.getByText('version 0')).toBeOnTheScreen();

    await act(async () => onChange('active'));
    expect(screen.getByText('version 1')).toBeOnTheScreen();

    // Already active: no second reload.
    await act(async () => onChange('active'));
    expect(screen.getByText('version 1')).toBeOnTheScreen();
  });

  it('stops listening when unmounted', async () => {
    const view = await render(
      <DataVersionProvider>
        <></>
      </DataVersionProvider>,
    );

    await view.unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('useDataVersion outside the provider is a programming error', async () => {
    await expect(renderHook(() => useDataVersion())).rejects.toThrow(
      'useDataVersion must be used inside DataVersionProvider.',
    );
  });
});
