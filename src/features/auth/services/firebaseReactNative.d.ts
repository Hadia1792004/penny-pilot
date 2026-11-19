import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

/**
 * Types only (D-108, F2). The React Native build of `@firebase/auth` — the one Metro bundles for
 * the phone and Jest loads (`package.json` moduleNameMapper) — exports `getReactNativePersistence`,
 * but the public types TypeScript resolves (`dist/auth-public.d.ts`) do not declare it. This adds
 * exactly the declaration of `dist/rn/index.rn.d.ts` for 13.1.0. The `import type` above makes
 * this an augmentation of `firebase/auth`, not a replacement of its types.
 */
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
