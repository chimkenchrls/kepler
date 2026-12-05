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
const LIFETIME: Record<string, number> = { n: 2 * MINUTE, d: 2 * DAY, m: 40 * DAY };

export function firestoreStore(db: FirestoreLike, now: () => Date): CountStore {
  return {
    increment: (key) =>
      db.runTransaction(async (tx) => {
        const ref = db.collection('counts').doc(key);
        const n = ((await tx.get(ref)).data()?.n ?? 0) + 1;
        tx.set(ref, { n, expires: new Date(now().getTime() + (LIFETIME[key[0]] ?? 2 * DAY)) });
        return n;
      }),
  };
}
