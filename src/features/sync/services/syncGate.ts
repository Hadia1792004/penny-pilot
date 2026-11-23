/**
 * One gate per opened profile database (D-123): it lets one sync run at a time and lets account
 * deletion and the cloud restore wait for a running sync before they start. It lives with the
 * database connection (`ProfileDatabaseProvider`), not with `SyncProvider`, which is mounted again
 * on every profile switch; so a sync that is still finishing is never forgotten.
 *
 * Account deletion and the restore also exclude each other (`tryExclusive`): one of them at a
 * time, so a restore never recreates documents while a deletion deletes them.
 */

export type SyncGate = {
  /** Starts a sync: the function that ends it, or `null` while blocked or another sync runs. */
  tryBegin(): (() => void) | null;
  /**
   * Claims the gate for account deletion or the restore: the function that releases it, or `null`
   * while another one holds it. Synchronous, so two taps in a row cannot both start one.
   */
  tryExclusive(): (() => void) | null;
  /** Blocks new syncs and waits for the running one; resolves to the function that unblocks. */
  blockAndDrain(): Promise<() => void>;
  /** Whether something (deletion, restore) has blocked new syncs. */
  isBlocked(): boolean;
};

/** Returns `run` wrapped so that only its first call does anything. */
function once(run: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    run();
  };
}

export function createSyncGate(): SyncGate {
  let blocks = 0;
  let running: Promise<void> | null = null;
  let exclusive = false;

  return {
    tryExclusive() {
      if (exclusive) return null;
      exclusive = true;
      return once(() => {
        exclusive = false;
      });
    },

    tryBegin() {
      if (blocks > 0 || running) return null;
      let finish = () => {};
      running = new Promise<void>((resolve) => {
        finish = resolve;
      });
      return once(() => {
        running = null;
        finish();
      });
    },

    async blockAndDrain() {
      blocks += 1;
      const unblock = once(() => {
        blocks -= 1;
      });
      // A sync can only start while nothing blocks, so after this wait none is running.
      while (running) await running;
      return unblock;
    },

    isBlocked() {
      return blocks > 0;
    },
  };
}
