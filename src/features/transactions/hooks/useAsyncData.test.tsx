import { act, renderHook } from '@testing-library/react-native';

import { useAsyncData } from './useTransactionData';

/** The shared loader behind the form and Home data hooks. */

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('useAsyncData', () => {
  it('is loading, then ready with the data', async () => {
    const pending = deferred<number>();
    const load = jest.fn(() => pending.promise);
    const { result } = await renderHook(() => useAsyncData('a', load, 'Numbers'));

    expect(result.current).toEqual({ status: 'loading' });

    await act(async () => pending.resolve(42));
    expect(result.current).toEqual({ status: 'ready', data: 42 });
  });

  it('reports an error with a retry that loads again', async () => {
    const load = jest
      .fn<Promise<number>, []>()
      .mockRejectedValueOnce(new Error('disk I/O error'))
      .mockResolvedValueOnce(7);
    const { result } = await renderHook(() => useAsyncData('a', load, 'Numbers'));
    await act(async () => {});

    expect(result.current.status).toBe('error');
    expect(consoleError).toHaveBeenCalledWith('Numbers could not be loaded.', expect.any(Error));

    await act(async () => {
      if (result.current.status === 'error') result.current.retry();
    });
    expect(result.current).toEqual({ status: 'ready', data: 7 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shows loading for a new key and ignores a late answer to the old one', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const loadFirst = () => first.promise;
    const loads: Record<string, () => Promise<string>> = {
      a: loadFirst,
      b: () => second.promise,
    };
    const { result, rerender } = await renderHook(
      ({ key }: { key: string }) => useAsyncData(key, loads[key] ?? loadFirst, 'Words'),
      { initialProps: { key: 'a' } },
    );

    await rerender({ key: 'b' });
    await act(async () => first.resolve('old'));
    expect(result.current).toEqual({ status: 'loading' });

    await act(async () => second.resolve('new'));
    expect(result.current).toEqual({ status: 'ready', data: 'new' });
  });

  it('with keepPrevious, shows the previous data while a newer request loads', async () => {
    const second = deferred<string>();
    const loads: Record<string, () => Promise<string>> = {
      a: () => Promise.resolve('old'),
      b: () => second.promise,
    };
    const fallback = () => Promise.resolve('unused');
    const { result, rerender } = await renderHook(
      ({ key }: { key: string }) =>
        useAsyncData(key, loads[key] ?? fallback, 'Words', { keepPrevious: true }),
      { initialProps: { key: 'a' } },
    );
    await act(async () => {});
    expect(result.current).toEqual({ status: 'ready', data: 'old' });

    await rerender({ key: 'b' });
    expect(result.current).toEqual({ status: 'ready', data: 'old', refreshing: true });

    await act(async () => second.resolve('new'));
    expect(result.current).toEqual({ status: 'ready', data: 'new' });
  });

  it('does not update after unmounting', async () => {
    const pending = deferred<number>();
    const { unmount } = await renderHook(() => useAsyncData('a', () => pending.promise, 'X'));

    await unmount();
    await act(async () => pending.reject(new Error('late')));

    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
