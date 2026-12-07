import type { Messages } from '../../src/orbi/protocol.ts';

export type CountStore = { get(key: string): Promise<number>; add(key: string, by: number): Promise<number> }; // add returns the new count
export type Kind = 'message' | 'lookup' | 'read' | 'line';
type Caps = { perMinute: number; messages: number; month: number; day: number }; // money in micro-dollars
type Started =
  | { ok: true; messages: Messages; giveBack(): Promise<void> }
  | { ok: false; reason: 'minute' | 'budgetMonth' | 'budgetDay' | 'messages' | 'line'; messages?: Messages };

export function memoryStore(): CountStore {
  const counts = new Map<string, number>(); // shortcut: never pruned, fine for a short-lived dev/test process
  return {
    async get(key) { return counts.get(key) ?? 0; },
    async add(key, by) {
      const n = (counts.get(key) ?? 0) + by;
      counts.set(key, n);
      return n;
    },
  };
}

export function createLimits(
  store: CountStore,
  now: () => Date,
  caps: Caps = { perMinute: 20, messages: 30, month: 5_000_000, day: 1_000_000 },
) {
  // Philippine time is UTC+8 with no DST: shift, then slice the ISO string.
  const manila = () => new Date(now().getTime() + 8 * 3_600_000).toISOString(); // 2026-12-05T18:00:00.000Z
  return {
    async start(installId: string, kind: Kind): Promise<Started> {
      const iso = manila();
      const [month, day, minute] = [iso.slice(0, 7), iso.slice(0, 10), iso.slice(0, 16)];
      const s = `s:${installId}:${month}`;
      const left = (n: number): Messages => ({ left: Math.max(0, caps.messages - n), of: caps.messages });
      if ((await store.add(`n:${installId}:${minute}`, 1)) > caps.perMinute) return { ok: false, reason: 'minute' };
      if ((await store.get(`c:${month}`)) >= caps.month) return { ok: false, reason: 'budgetMonth' };
      if ((await store.get(`d:${day}`)) >= caps.day) return { ok: false, reason: 'budgetDay' };
      let undo: string | null = null;
      let used = 0;
      if (kind === 'message') {
        used = await store.add(s, 1);
        if (used > caps.messages) return { ok: false, reason: 'messages', messages: left(used) };
        undo = s;
      } else {
        used = await store.get(s);
        if (kind === 'lookup' && used > 0) undo = s; // a failed look-up round gives back the message that began it
        if (kind === 'read' && used >= caps.messages) return { ok: false, reason: 'messages', messages: left(used) };
        if (kind === 'line') {
          const h = `h:${installId}:${day}`;
          if ((await store.add(h, 1)) > 1) return { ok: false, reason: 'line' };
          undo = h;
        }
      }
      return { ok: true, messages: left(used), giveBack: async () => { if (undo) await store.add(undo, -1); } };
    },
    async spend(microDollars: number) {
      const iso = manila();
      await store.add(`c:${iso.slice(0, 7)}`, microDollars);
      await store.add(`d:${iso.slice(0, 10)}`, microDollars);
    },
  };
}
