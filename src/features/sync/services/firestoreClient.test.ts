/** Firestore is created on first use, once, on the account's Firebase app (D-113, NFR-08). */

const mockInitializeFirestore = jest.fn((_app: unknown, _settings: unknown) => ({ kind: 'db' }));
const mockGetFirebaseAuth = jest.fn((): { app: string } | null => ({ app: 'the-app' }));

jest.mock('firebase/firestore', () => ({
  initializeFirestore: (app: unknown, settings: unknown) => mockInitializeFirestore(app, settings),
  memoryLocalCache: () => 'memory-cache',
}));
jest.mock('@/features/auth/services/firebaseClient', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

function freshModule() {
  let loaded: typeof import('./firestoreClient') | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<typeof import('./firestoreClient')>('./firestoreClient');
  });
  if (!loaded) throw new Error('not loaded');
  return loaded;
}

beforeEach(() => {
  mockInitializeFirestore.mockClear();
  mockGetFirebaseAuth.mockClear();
});

describe('getFirebaseFirestore', () => {
  it('without Firebase settings there is no Firestore and nothing starts', () => {
    mockGetFirebaseAuth.mockReturnValueOnce(null);
    expect(freshModule().getFirebaseFirestore()).toBeNull();
    expect(mockInitializeFirestore).not.toHaveBeenCalled();
  });

  it("starts once, on the account's app, with a memory cache and long-polling detection", () => {
    const { getFirebaseFirestore } = freshModule();

    expect(getFirebaseFirestore()).toEqual({ kind: 'db' });
    expect(getFirebaseFirestore()).toEqual({ kind: 'db' });

    expect(mockInitializeFirestore).toHaveBeenCalledTimes(1);
    expect(mockInitializeFirestore).toHaveBeenCalledWith('the-app', {
      localCache: 'memory-cache',
      experimentalAutoDetectLongPolling: true,
    });
  });
});
