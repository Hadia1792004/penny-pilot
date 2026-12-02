import { FirebaseError, initializeApp } from 'firebase/app';
import { getReactNativePersistence, initializeAuth, onAuthStateChanged } from 'firebase/auth';

/**
 * Jest loads Firebase's React Native builds (D-108, F2 decision E1). `firebase/app` and
 * `firebase/auth` only re-export `@firebase/app` and `@firebase/auth` as ES modules, which Jest
 * does not transform, so `package.json` maps them; `firebase/auth` is mapped to the React Native
 * build file itself, because Jest resolves a mapped name without the `react-native` export
 * condition. Only that build exports `getReactNativePersistence` (typed by
 * `firebaseReactNative.d.ts`); in any other build it would be undefined.
 */

describe('Firebase SDK in Jest', () => {
  it('loads the React Native build of firebase/auth, with getReactNativePersistence', () => {
    expect(typeof getReactNativePersistence).toBe('function');
    expect(typeof initializeAuth).toBe('function');
    expect(typeof onAuthStateChanged).toBe('function');
  });

  it('loads firebase/app', () => {
    expect(typeof initializeApp).toBe('function');
    expect(typeof FirebaseError).toBe('function');
  });
});
