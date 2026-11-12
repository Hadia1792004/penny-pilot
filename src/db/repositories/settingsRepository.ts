import type { DbClient } from '../client';

/**
 * Settings table (DATABASE_DESIGN.md §4.4): one row per key, values stored as text. Callers
 * validate values with the Zod schemas in `src/validation/settings.ts`.
 */

/** The stored value, or `null` when the key has no row. */
export async function getSetting(db: DbClient, key: string): Promise<string | null> {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
    key,
  ]);
  return row?.value ?? null;
}

/** Creates or replaces a setting; `now` is the ISO UTC time stored in `updated_at`. */
export async function setSetting(
  db: DbClient,
  key: string,
  value: string,
  now: string,
): Promise<void> {
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now],
  );
}
