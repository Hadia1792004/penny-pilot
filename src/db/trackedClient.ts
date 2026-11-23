import type { DbClient, RunResult, SqlParams } from './client';

export type TrackedClient = {
  client: DbClient;
  /** Resolves once no call started through `client` is still running. */
  drain(): Promise<void>;
};

/**
 * Counts the calls running through a client, so a profile's connection is closed only after the
 * last query of the screens that just unmounted has finished (D-122). A transaction counts once:
 * the queries inside it go through `tx`, not through this client.
 */
export function trackClient(inner: DbClient): TrackedClient {
  let running = 0;
  let waiting: (() => void)[] = [];

  async function track<T>(call: () => Promise<T>): Promise<T> {
    running += 1;
    try {
      return await call();
    } finally {
      running -= 1;
      if (running === 0) for (const done of waiting.splice(0)) done();
    }
  }

  const client: DbClient = {
    run: (sql: string, params?: SqlParams): Promise<RunResult> =>
      track(() => inner.run(sql, params)),
    getFirst: <T>(sql: string, params?: SqlParams) => track(() => inner.getFirst<T>(sql, params)),
    getAll: <T>(sql: string, params?: SqlParams) => track(() => inner.getAll<T>(sql, params)),
    exec: (sql: string) => track(() => inner.exec(sql)),
    withTransaction: <T>(work: (tx: DbClient) => Promise<T>) =>
      track(() => inner.withTransaction(work)),
  };

  return {
    client,
    drain: () =>
      running === 0
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            waiting = [...waiting, resolve];
          }),
  };
}
