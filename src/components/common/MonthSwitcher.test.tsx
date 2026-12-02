import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AppProviders } from '@/test/providers';

import { MonthSwitcher } from './MonthSwitcher';

/** Home month switcher (UI_UX_AND_BRANDING.md §5.3, FR-DSH-08, D-100). */

const press = async (name: string) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

describe('MonthSwitcher', () => {
  it('shows the month as a header with its caption', async () => {
    await render(
      <MonthSwitcher
        label="November 2026"
        caption="This month"
        onPrevious={jest.fn()}
        onNext={jest.fn()}
      />,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('header', { name: 'November 2026' })).toBeOnTheScreen();
    expect(screen.getByText('This month')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Back to this month' })).toBeNull();
  });

  it('moves to the previous and next month', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    await render(<MonthSwitcher label="October 2026" onPrevious={onPrevious} onNext={onNext} />, {
      wrapper: AppProviders,
    });

    await press('Previous month');
    await press('Next month');

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables a direction that has no month to go to', async () => {
    const onNext = jest.fn();
    await render(
      <MonthSwitcher label="November 2026" onPrevious={jest.fn()} onNext={onNext} nextDisabled />,
      { wrapper: AppProviders },
    );

    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled();
    await press('Next month');
    expect(onNext).not.toHaveBeenCalled();
  });

  it('offers "Back to this month" instead of the caption when given', async () => {
    const onCurrent = jest.fn();
    await render(
      <MonthSwitcher
        label="October 2026"
        caption="This month"
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        onCurrent={onCurrent}
      />,
      { wrapper: AppProviders },
    );

    expect(screen.queryByText('This month')).toBeNull();
    await press('Back to this month');
    expect(onCurrent).toHaveBeenCalledTimes(1);
  });
});
