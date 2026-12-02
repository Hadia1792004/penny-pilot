import type { DbClient } from './client';
import { trackClient } from './trackedClient';

/** A promise the test resolves later. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function fakeClient(pending: Promise<unknown>): DbClient {
  const wait = <T>() => pending.then(() => [] as unknown as T);
  return {
    run: () => pending.then(() => ({ changes: 1, lastInsertRowId: 1 })),
    getFirst: <T>() => wait<T>(),
    getAll: <T>() => wait<T>(),
    exec: () => pending.then(() => undefined),
    withTransaction: (work) => pending.then(() => work(fakeClient(Promise.resolve()))),
  };
}

describe('trackClient (D-122)', () => {
  it('drains at once when nothing is running', async () => {
    const { drain } = trackClient(fakeClient(Promise.resolve()));
    await expect(drain()).resolves.toBeUndefined();
  });

  it('waits for every running call, then resolves', async () => {
    const gate = deferred<void>();
    const { client, drain } = trackClient(fakeClient(gate.promise));
    const calls = [
      client.run('UPDATE x SET y = 1'),
      client.getFirst('SELECT 1'),
      client.getAll('SELECT 1'),
      client.exec('PRAGMA x'),
      client.withTransaction(async (tx) => tx.getAll('SELECT 1')),
    ];
    let drained = false;
    const draining = drain().then(() => {
      drained = true;
    });

    await Promise.resolve();
    expect(drained).toBe(false);

    gate.resolve();
    await Promise.all(calls);
    await draining;
    expect(drained).toBe(true);
  });

  it('counts a failed call as finished', async () => {
    const inner = fakeClient(Promise.reject(new Error('disk I/O error')));
    const { client, drain } = trackClient(inner);

    await expect(client.getAll('SELECT 1')).rejects.toThrow('disk I/O error');
    await expect(drain()).resolves.toBeUndefined();
  });

  it('passes results through unchanged', async () => {
    const { client } = trackClient(fakeClient(Promise.resolve()));
    await expect(client.run('UPDATE x SET y = 1')).resolves.toEqual({
      changes: 1,
      lastInsertRowId: 1,
    });
  });
});
