import { createSyncGate } from './syncGate';

/**
 * The sync gate (D-123): one sync at a time; deletion and restore wait for a running sync and
 * exclude each other.
 */

describe('createSyncGate', () => {
  it('lets one sync run at a time', () => {
    const gate = createSyncGate();
    const end = gate.tryBegin();
    expect(end).not.toBeNull();
    expect(gate.tryBegin()).toBeNull();
    end?.();
    expect(gate.tryBegin()).not.toBeNull();
  });

  it('ending a sync twice is harmless', () => {
    const gate = createSyncGate();
    const end = gate.tryBegin();
    end?.();
    const next = gate.tryBegin();
    end?.();
    // The second call did not end the sync that started after the first.
    expect(gate.tryBegin()).toBeNull();
    next?.();
  });

  it('blockAndDrain waits for the running sync, then refuses new ones', async () => {
    const gate = createSyncGate();
    const events: string[] = [];
    const end = gate.tryBegin();
    const drained = gate.blockAndDrain().then((unblock) => {
      events.push('drained');
      return unblock;
    });

    await Promise.resolve();
    expect(events).toEqual([]);
    expect(gate.isBlocked()).toBe(true);
    expect(gate.tryBegin()).toBeNull();

    end?.();
    const unblock = await drained;
    expect(events).toEqual(['drained']);
    expect(gate.tryBegin()).toBeNull();

    unblock();
    unblock();
    expect(gate.isBlocked()).toBe(false);
    expect(gate.tryBegin()).not.toBeNull();
  });

  it('with nothing running it resolves at once', async () => {
    const gate = createSyncGate();
    const unblock = await gate.blockAndDrain();
    expect(gate.tryBegin()).toBeNull();
    unblock();
    expect(gate.tryBegin()).not.toBeNull();
  });

  it('stays blocked until every block is released', async () => {
    const gate = createSyncGate();
    const first = await gate.blockAndDrain();
    const second = await gate.blockAndDrain();
    first();
    expect(gate.tryBegin()).toBeNull();
    second();
    expect(gate.tryBegin()).not.toBeNull();
  });

  it('tryExclusive lets one deletion or restore hold it at a time', () => {
    const gate = createSyncGate();
    const leave = gate.tryExclusive();
    expect(leave).not.toBeNull();
    expect(gate.tryExclusive()).toBeNull();
    // It does not block syncs by itself; blockAndDrain does.
    const end = gate.tryBegin();
    expect(end).not.toBeNull();
    end?.();

    leave?.();
    const next = gate.tryExclusive();
    leave?.();
    // Leaving twice did not free the claim that came after the first.
    expect(gate.tryExclusive()).toBeNull();
    next?.();
    expect(gate.tryExclusive()).not.toBeNull();
  });

  it('two gates (two profile databases) are independent', async () => {
    const guest = createSyncGate();
    const account = createSyncGate();
    await account.blockAndDrain();
    expect(guest.tryBegin()).not.toBeNull();
    expect(account.tryBegin()).toBeNull();
  });
});
