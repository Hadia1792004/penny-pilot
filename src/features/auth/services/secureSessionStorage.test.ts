import {
  CHUNK_LENGTH,
  createSecureSessionStorage,
  type SecureKeyValueStore,
} from './secureSessionStorage';

/**
 * The session storage adapter (D-104): values are split into SecureStore chunks and only ever
 * returned complete. SecureStore is native, so a recording in-memory fake stands in for it; it
 * applies SecureStore's own key rule. The phone check is a manual test.
 */

type FakeStore = SecureKeyValueStore & { values: Map<string, string>; failGet: boolean };

function fakeStore(): FakeStore {
  const values = new Map<string, string>();
  const checkKey = (key: string) => {
    if (!/^[\w.-]+$/.test(key)) throw new Error('Invalid key provided to SecureStore.');
  };
  const store: FakeStore = {
    values,
    failGet: false,
    async getItemAsync(key) {
      checkKey(key);
      if (store.failGet) throw new Error('Keystore unavailable');
      return values.get(key) ?? null;
    },
    async setItemAsync(key, value) {
      checkKey(key);
      values.set(key, value);
    },
    async deleteItemAsync(key) {
      checkKey(key);
      values.delete(key);
    },
  };
  return store;
}

const KEY = 'hisaab-auth';
let store: FakeStore;
let storage: ReturnType<typeof createSecureSessionStorage>;

beforeEach(() => {
  store = fakeStore();
  storage = createSecureSessionStorage(store);
});

describe('secure session storage', () => {
  it('stores a short value in one chunk and reads it back', async () => {
    await storage.setItem(KEY, '{"access_token":"a"}');

    await expect(storage.getItem(KEY)).resolves.toBe('{"access_token":"a"}');
    expect([...store.values.keys()].sort()).toEqual([`${KEY}.0`, `${KEY}.index`]);
  });

  it('splits a long session into chunks no longer than CHUNK_LENGTH', async () => {
    const value = 'x'.repeat(CHUNK_LENGTH * 2 + 5);

    await storage.setItem(KEY, value);

    expect(JSON.parse(store.values.get(`${KEY}.index`) ?? '')).toEqual({
      chunks: 3,
      length: value.length,
    });
    for (const n of [0, 1, 2]) {
      expect((store.values.get(`${KEY}.${n}`) ?? '').length).toBeLessThanOrEqual(CHUNK_LENGTH);
    }
    await expect(storage.getItem(KEY)).resolves.toBe(value);
  });

  it('stores an empty value as one empty chunk', async () => {
    await storage.setItem(KEY, '');
    await expect(storage.getItem(KEY)).resolves.toBe('');
  });

  it('removes the extra chunks when a shorter value replaces a longer one', async () => {
    await storage.setItem(KEY, 'y'.repeat(CHUNK_LENGTH * 3));
    await storage.setItem(KEY, 'short');

    await expect(storage.getItem(KEY)).resolves.toBe('short');
    expect([...store.values.keys()].sort()).toEqual([`${KEY}.0`, `${KEY}.index`]);
  });

  it('returns null for a key that was never stored', async () => {
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });

  it('removes every chunk and the index', async () => {
    await storage.setItem(KEY, 'z'.repeat(CHUNK_LENGTH + 1));
    await storage.setItem('other-key', 'kept');

    await storage.removeItem(KEY);

    await expect(storage.getItem(KEY)).resolves.toBeNull();
    expect([...store.values.keys()].sort()).toEqual(['other-key.0', 'other-key.index']);
  });

  it('removing a key that does not exist is harmless', async () => {
    await expect(storage.removeItem(KEY)).resolves.toBeUndefined();
  });

  describe('never returns a damaged session', () => {
    it('a missing chunk: returns null and clears what is left', async () => {
      await storage.setItem(KEY, 'w'.repeat(CHUNK_LENGTH * 2));
      store.values.delete(`${KEY}.1`);

      await expect(storage.getItem(KEY)).resolves.toBeNull();
      expect(store.values.size).toBe(0);
    });

    it('a chunk of the wrong length: returns null and clears it', async () => {
      await storage.setItem(KEY, 'value');
      store.values.set(`${KEY}.0`, 'valu');

      await expect(storage.getItem(KEY)).resolves.toBeNull();
      expect(store.values.size).toBe(0);
    });

    it.each(['not json', '{"chunks":"2","length":5}', '{"chunks":1}', 'null'])(
      'an unreadable index %p: returns null',
      async (index) => {
        store.values.set(`${KEY}.index`, index);
        store.values.set(`${KEY}.0`, 'value');

        await expect(storage.getItem(KEY)).resolves.toBeNull();
      },
    );

    it('an interrupted write (chunks written, index not yet): returns null', async () => {
      await storage.setItem(KEY, 'old');
      const set = store.setItemAsync;
      // Fail when the index is about to be written.
      store.setItemAsync = async (key, value) => {
        if (key.endsWith('.index')) throw new Error('interrupted');
        return set(key, value);
      };

      await expect(storage.setItem(KEY, 'new value')).rejects.toThrow('interrupted');

      await expect(storage.getItem(KEY)).resolves.toBeNull();
    });

    it('an unreadable Keystore: returns null instead of throwing', async () => {
      await storage.setItem(KEY, 'value');
      store.failGet = true;

      await expect(storage.getItem(KEY)).resolves.toBeNull();
    });
  });

  it('passes a failed write on, so a sign-in is never reported as saved when it was not', async () => {
    store.setItemAsync = async () => {
      throw new Error('disk full');
    };

    await expect(storage.setItem(KEY, 'value')).rejects.toThrow('disk full');
  });

  it('logs nothing, so a session can never appear in the log', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => {}),
    );
    try {
      await storage.setItem(KEY, 'secret-refresh-token');
      await storage.getItem(KEY);
      store.failGet = true;
      await storage.getItem(KEY);
      await storage.removeItem(KEY);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});
