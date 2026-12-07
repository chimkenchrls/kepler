import test from 'node:test';
import assert from 'node:assert/strict';
import { firestoreStore } from './firestoreStore.ts';
import type { FirestoreLike } from './firestoreStore.ts';

type Doc = { n: number; expires: Date };

// Fake Firestore: in-memory docs, transactions run one at a time (like contention retries would).
function fakeDb() {
  const docs = new Map<string, Doc>();
  let queue: Promise<unknown> = Promise.resolve();
  const db: FirestoreLike = {
    collection: (_name) => ({ doc: (id) => ({ id }) }),
    runTransaction: (fn) => {
      const run = queue.then(() => fn({
        get: async (ref) => { const d = docs.get(ref.id); return { data: () => d }; },
        set: (ref, data) => { docs.set(ref.id, data as Doc); },
      }));
      queue = run.catch(() => {});
      return run;
    },
  };
  return { db, docs };
}
const now = () => new Date('2026-12-05T10:00:00.000Z');

test('counts up from 1', async () => {
  const store = firestoreStore(fakeDb().db, now);
  assert.equal(await store.add('n:a:1', 1), 1);
  assert.equal(await store.add('n:a:1', 1), 2);
});

test('25 concurrent increments return exactly 1..25', async () => {
  const store = firestoreStore(fakeDb().db, now);
  const got = await Promise.all(Array.from({ length: 25 }, () => store.add('d:2026-12-05', 1)));
  assert.deepEqual([...got].sort((a, b) => a - b), Array.from({ length: 25 }, (_, i) => i + 1));
});

test('expires is set per key kind', async () => {
  const { db, docs } = fakeDb();
  const store = firestoreStore(db, now);
  for (const k of ['n:a:1', 'd:x', 'h:a:x', 's:a:x', 'c:x']) await store.add(k, 1);
  const at = (k: string) => docs.get(k)!.expires.getTime() - now().getTime();
  assert.equal(at('n:a:1'), 2 * 60_000);
  assert.equal(at('d:x'), 2 * 86_400_000);
  assert.equal(at('h:a:x'), 2 * 86_400_000);
  assert.equal(at('s:a:x'), 40 * 86_400_000);
  assert.equal(at('c:x'), 40 * 86_400_000);
});

test('get of a missing key is 0, and add(-1) undoes', async () => {
  const store = firestoreStore(fakeDb().db, now);
  assert.equal(await store.get('s:a:x'), 0);
  await store.add('s:a:x', 1);
  assert.equal(await store.add('s:a:x', -1), 0);
  assert.equal(await store.get('s:a:x'), 0);
});
