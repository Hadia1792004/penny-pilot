import { act, renderHook } from '@testing-library/react-native';

import { useCooldown } from './useCooldown';

/** The resend wait (D-111). */

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useCooldown', () => {
  it('has no wait until it is started', async () => {
    const { result } = await renderHook(() => useCooldown(60));

    expect(result.current.remaining).toBe(0);
  });

  it('counts down in whole seconds and stops at 0', async () => {
    const setIntervalSpy = jest.spyOn(globalThis, 'setInterval');
    const clearIntervalSpy = jest.spyOn(globalThis, 'clearInterval');
    const { result } = await renderHook(() => useCooldown(60));

    await act(async () => result.current.start());
    expect(result.current.remaining).toBe(60);
    const timer = setIntervalSpy.mock.results.at(-1)?.value;

    await act(async () => jest.advanceTimersByTime(15_000));
    expect(result.current.remaining).toBe(45);

    await act(async () => jest.advanceTimersByTime(45_000));
    expect(result.current.remaining).toBe(0);
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });

  it('can be started again after it ends', async () => {
    const { result } = await renderHook(() => useCooldown(5));

    await act(async () => result.current.start());
    await act(async () => jest.advanceTimersByTime(5_000));
    expect(result.current.remaining).toBe(0);

    await act(async () => result.current.start());
    expect(result.current.remaining).toBe(5);
  });

  it('stops its timer when the screen closes', async () => {
    const setIntervalSpy = jest.spyOn(globalThis, 'setInterval');
    const clearIntervalSpy = jest.spyOn(globalThis, 'clearInterval');
    const { result, unmount } = await renderHook(() => useCooldown(60));

    await act(async () => result.current.start());
    const timer = setIntervalSpy.mock.results.at(-1)?.value;
    expect(clearIntervalSpy).not.toHaveBeenCalledWith(timer);

    await act(async () => unmount());
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });
});
