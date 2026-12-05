export type CountStore = { increment(key: string): Promise<number> };
type Caps = { perInstallMonth: number; perInstallMinute: number; allDay: number };

export function memoryStore(): CountStore {
  const counts = new Map<string, number>(); // shortcut: never pruned, fine for a short-lived dev/test process
  return {
    async increment(key) {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n;
    },
  };
}

export function createLimits(
  store: CountStore,
  now: () => Date,
  caps: Caps = { perInstallMonth: 500, perInstallMinute: 20, allDay: 3000 },
) {
  return {
    async check(installId: string): Promise<'ok' | 'month' | 'minute' | 'day'> {
      const iso = now().toISOString(); // UTC: 2026-12-05T10:00:00.000Z
      const [month, day, minute] = [iso.slice(0, 7), iso.slice(0, 10), iso.slice(0, 16)];
      // Short-circuit so refused calls don't burn the shared daily budget.
      if ((await store.increment(`n:${installId}:${minute}`)) > caps.perInstallMinute) return 'minute';
      if ((await store.increment(`m:${installId}:${month}`)) > caps.perInstallMonth) return 'month';
      if ((await store.increment(`d:${day}`)) > caps.allDay) return 'day';
      return 'ok';
    },
  };
}
