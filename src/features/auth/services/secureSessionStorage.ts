import * as SecureStore from 'expo-secure-store';

/**
 * Where the signed-in session is kept (D-104; Firebase since D-108, through
 * `firebaseSessionStorage`, which makes Firebase's key names safe first): only in Android's
 * encrypted storage (`expo-secure-store`, Keystore-backed) — never in SQLite, AsyncStorage, files
 * or logs.
 *
 * A session (access token, refresh token and user details) can be longer than one SecureStore
 * value should hold, so each value is split into chunks of at most `CHUNK_LENGTH` characters,
 * plus a small index entry. A value is only returned when every chunk is present and the total
 * length matches the index; anything else is treated as "signed out" and cleared, so a broken
 * write can never hand Firebase a damaged session.
 */

/** Well under the 2,048 bytes earlier SecureStore versions warned about (session JSON is ASCII). */
export const CHUNK_LENGTH = 1800;

/** The three SecureStore calls this adapter needs; replaced by a fake in tests. */
export type SecureKeyValueStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

/** The storage interface the auth client expects (Firebase's `ReactNativeAsyncStorage`). */
export type SessionStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

type ChunkIndex = { chunks: number; length: number };

const indexKey = (key: string) => `${key}.index`;
const chunkKey = (key: string, n: number) => `${key}.${n}`;

function parseIndex(raw: string | null): ChunkIndex | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'chunks' in value &&
      'length' in value &&
      Number.isSafeInteger(value.chunks) &&
      Number.isSafeInteger(value.length)
    ) {
      return { chunks: Number(value.chunks), length: Number(value.length) };
    }
  } catch {
    // Unreadable index: treated like a missing one below.
  }
  return null;
}

export function createSecureSessionStorage(
  store: SecureKeyValueStore = SecureStore,
): SessionStorage {
  /** Deletes the index first, so a half-finished removal can never look like a valid session. */
  async function remove(key: string, chunks: number): Promise<void> {
    await store.deleteItemAsync(indexKey(key));
    for (let n = 0; n < chunks; n += 1) await store.deleteItemAsync(chunkKey(key, n));
  }

  async function storedChunkCount(key: string): Promise<number> {
    try {
      return parseIndex(await store.getItemAsync(indexKey(key)))?.chunks ?? 0;
    } catch {
      return 0;
    }
  }

  return {
    async getItem(key) {
      try {
        const index = parseIndex(await store.getItemAsync(indexKey(key)));
        if (!index) return null;
        const parts: string[] = [];
        for (let n = 0; n < index.chunks; n += 1) {
          const part = await store.getItemAsync(chunkKey(key, n));
          if (part === null) break;
          parts.push(part);
        }
        const value = parts.join('');
        if (parts.length === index.chunks && value.length === index.length) return value;
        await remove(key, index.chunks);
        return null;
      } catch {
        // The Keystore can become unreadable (e.g. after the screen lock is removed): the user
        // simply has to sign in again. Nothing about the value is logged.
        return null;
      }
    },

    async setItem(key, value) {
      const previous = await storedChunkCount(key);
      const chunks = Math.max(1, Math.ceil(value.length / CHUNK_LENGTH));
      // The index goes last, so until it is written the old value stays complete or none is read.
      await store.deleteItemAsync(indexKey(key));
      for (let n = 0; n < chunks; n += 1) {
        await store.setItemAsync(
          chunkKey(key, n),
          value.slice(n * CHUNK_LENGTH, (n + 1) * CHUNK_LENGTH),
        );
      }
      await store.setItemAsync(indexKey(key), JSON.stringify({ chunks, length: value.length }));
      for (let n = chunks; n < previous; n += 1) await store.deleteItemAsync(chunkKey(key, n));
    },

    async removeItem(key) {
      await remove(key, await storedChunkCount(key));
    },
  };
}
