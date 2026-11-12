import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  type RenderResult,
} from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { useToast } from '@/providers/ToastProvider';
import { AppProviders } from '@/test/providers';
import { duration, lightColors } from '@/theme';

import { Button } from './Button';
import { Dialog } from './Dialog';
import { ErrorBanner } from './ErrorBanner';
import { Sheet } from './Sheet';
import { AppText } from './AppText';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

/** The Modal host, whose onRequestClose Android Back calls. */
function modalOf(root: RenderResult['root']) {
  const modal = root?.queryAll((node) => typeof node.props.onRequestClose === 'function')[0];
  if (!modal) throw new Error('no Modal rendered');
  return modal;
}

const flat = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as never) ?? {};

describe('ErrorBanner', () => {
  it('is announced as an alert with the message and a Try again action', async () => {
    const onRetry = jest.fn();
    await render(<ErrorBanner message="Couldn't load your data." onRetry={onRetry} />, {
      wrapper: AppProviders,
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Couldn't load your data\./);
    expect(flat(alert.parent ?? alert).borderColor).toBe(lightColors.error);

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('has no button without onRetry', async () => {
    await render(<ErrorBanner message="Something went wrong." />, { wrapper: AppProviders });

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('Toast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function ShowButton({ message }: { message: string }) {
    const { showToast } = useToast();
    return <Button label={`Show ${message}`} onPress={() => showToast(message)} />;
  }

  it('shows a message for 3 seconds and announces it to TalkBack (§3.5)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(<ShowButton message="Transaction saved" />, { wrapper: AppProviders });

    await fireEvent.press(screen.getByRole('button', { name: 'Show Transaction saved' }));
    const text = screen.getByText('Transaction saved');
    expect(announce).toHaveBeenCalledWith('Transaction saved');
    // Inverse colours: background-coloured text on a textPrimary box.
    expect(flat(text).color).toBe(lightColors.background);

    await act(async () => {
      jest.advanceTimersByTime(duration.toastMs - 1);
    });
    expect(screen.getByText('Transaction saved')).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Transaction saved')).toBeNull();
  });

  it('replaces the current toast and restarts the 3 seconds', async () => {
    await render(
      <>
        <ShowButton message="First" />
        <ShowButton message="Second" />
      </>,
      { wrapper: AppProviders },
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Show First' }));
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Show Second' }));

    expect(screen.queryByText('First')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByText('Second')).toBeOnTheScreen();
  });

  it('useToast throws outside ToastProvider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(renderHook(() => useToast())).rejects.toThrow(
      'useToast() must be used inside <ToastProvider>.',
    );
  });
});

describe('Sheet', () => {
  it('shows its title and content, and closes with the Close button and Android Back', async () => {
    const onClose = jest.fn();
    const { root } = await render(
      <Sheet visible title="Filter and sort" onClose={onClose}>
        <AppText>Type</AppText>
      </Sheet>,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('header', { name: 'Filter and sort' })).toBeOnTheScreen();
    expect(screen.getByText('Type')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    // Android Back calls the Modal's onRequestClose.
    await fireEvent(modalOf(root), 'requestClose');

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders nothing while hidden', async () => {
    await render(
      <Sheet visible={false} title="Set budget" onClose={jest.fn()}>
        <AppText>Amount</AppText>
      </Sheet>,
      { wrapper: AppProviders },
    );

    expect(screen.queryByText('Set budget')).toBeNull();
  });
});

describe('Dialog', () => {
  it('shows the question and runs the chosen action (§5.4)', async () => {
    const onCancel = jest.fn();
    const onDelete = jest.fn();
    await render(
      <Dialog
        visible
        title="Delete this transaction?"
        message="This can't be undone."
        onDismiss={onCancel}
        actions={[
          { label: 'Cancel', onPress: onCancel },
          { label: 'Delete', onPress: onDelete, variant: 'destructive' },
        ]}
      />,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('header', { name: 'Delete this transaction?' })).toBeOnTheScreen();
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(flat(deleteButton).backgroundColor).toBe(lightColors.error);
    expect(flat(screen.getByRole('button', { name: 'Cancel' })).backgroundColor).toBe(
      'transparent',
    );

    await fireEvent.press(deleteButton);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('is dismissed by Android Back', async () => {
    const onDismiss = jest.fn();
    const { root } = await render(
      <Dialog visible title="Discard changes?" onDismiss={onDismiss} actions={[]} />,
      {
        wrapper: AppProviders,
      },
    );

    await fireEvent(modalOf(root), 'requestClose');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
