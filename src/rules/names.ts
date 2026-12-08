import type { AccountKind } from '../db/accounts';

/** Common banks, offered when adding a bank Account. Names only, never logos (docs/vision.md). */
export const BANKS = ['BDO', 'BPI', 'Metrobank', 'Landbank', 'UnionBank', 'RCBC', 'PNB', 'GoTyme', 'MariBank', 'CIMB'];

const KNOWN = new Map<string, { name: string; kind: AccountKind }>([
  ...([['Cash', 'cash'], ['GCash', 'gcash'], ['Maya', 'maya']] as const),
  ...BANKS.map((name) => [name, 'bank'] as const),
].map(([name, kind]) => [name.toLowerCase(), { name, kind }]));

const words = (text: string) => text.trim().split(/\s+/);

/** A name as saved: "gcash" → "GCash", "bpi savings" → "BPI Savings". Capitals you typed stay ("iPhone"), unless the name is a known one. */
export function tidyName(text: string): string {
  return words(text)
    .map((w) => KNOWN.get(w.toLowerCase())?.name ?? (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** The kind an Account's name gives away, or null. A wallet or bank wins over the plain word cash ("Cash sa BPI"). */
export function kindOf(name: string): AccountKind | null {
  const kinds = words(name).flatMap((w) => KNOWN.get(w.toLowerCase())?.kind ?? []);
  return kinds.find((k) => k !== 'cash') ?? kinds[0] ?? null;
}
