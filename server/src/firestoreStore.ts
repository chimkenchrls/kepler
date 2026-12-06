import type { CountStore } from './limits.ts';

// The slice of the Firestore client we use, so tests can pass a fake.
type Ref = { id: string };
export type FirestoreLike = {
  collection(name: string): { doc(id: string): Ref };
  runTransaction<T>(fn: (tx: {
    get(ref: Ref): Promise<{ data(): { n?: number } | undefined }>;
    set(ref: Ref, data: { n: number; expires: Date }): unknown;
  }) => Promise<T>): Promise<T>;
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// Key prefix says how long the count matters; the Firestore TTL policy on `expires` deletes it later.
// A month counter that expired early would reset the budget, hence 40 days for `s` and `c`.
const LIFETIME: Record<string, number> = { n: 2 * MINUTE, d: 2 * DAY, h: 2 * DAY, s: 40 * DAY, c: 40 * DAY };

export function firestoreStore(db: FirestoreLike, now: () => Date): CountStore {
  const ref = (key: string) => db.collection('counts').doc(key);
  return {
    get: (key) => db.runTransaction(async (tx) => (await tx.get(ref(key))).data()?.n ?? 0),
    add: (key, by) =>
      db.runTransaction(async (tx) => {
        const r = ref(key);
        const n = ((await tx.get(r)).data()?.n ?? 0) + by;
        tx.set(r, { n, expires: new Date(now().getTime() + (LIFETIME[key[0]] ?? 2 * DAY)) });
        return n;
      }),
  };
}
