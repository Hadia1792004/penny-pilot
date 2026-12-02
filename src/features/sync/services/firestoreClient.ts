import { initializeFirestore, memoryLocalCache, type Firestore } from 'firebase/firestore';

import { getFirebaseAuth } from '@/features/auth/services/firebaseClient';

/**
 * Cloud Firestore for the sync (D-112, D-113), on the same Firebase app as the account. Created on
 * first use — only when a signed-in user syncs — so nothing is sent without an account (NFR-08).
 * The cache is memory only: SQLite is the phone's copy, and Firestore never queues writes on
 * disk. Long polling is detected automatically, which React Native needs.
 */

let cached: Firestore | null = null;

/** The app's Firestore, or `null` when `.env` has no valid Firebase settings. */
export function getFirebaseFirestore(): Firestore | null {
  if (cached) return cached;
  const auth = getFirebaseAuth();
  if (!auth) return null;
  cached = initializeFirestore(auth.app, {
    localCache: memoryLocalCache(),
    experimentalAutoDetectLongPolling: true,
  });
  return cached;
}
