import type { DbClient } from '@/db/client';
import {
  countRecordsKeptOnPhone,
  getBudgetHeldStatus,
  getCategoryHeldStatus,
  getTransactionHeldStatus,
  type HeldStatus,
} from '@/db/repositories/syncRepository';

/**
 * Held records (D-122): whether a record's changes stay on this phone, for the screens that edit
 * or delete it, and how many records stay on the phone. No React or UI code.
 */

export type { HeldStatus };

export type HeldTarget =
  | { kind: 'transaction'; id: number }
  | { kind: 'category'; id: number }
  /** The budget record a change in `month` writes (`categoryId` null: the overall budget). */
  | { kind: 'budget'; categoryId: number | null; month: string };

export const NOT_HELD: HeldStatus = { keptOnPhone: false, inCloud: false };

export function loadHeldStatus(db: DbClient, target: HeldTarget): Promise<HeldStatus> {
  switch (target.kind) {
    case 'transaction':
      return getTransactionHeldStatus(db, target.id);
    case 'category':
      return getCategoryHeldStatus(db, target.id);
    case 'budget':
      return getBudgetHeldStatus(db, target.categoryId, target.month);
  }
}

export function loadKeptOnPhoneCount(db: DbClient): Promise<number> {
  return countRecordsKeptOnPhone(db);
}
