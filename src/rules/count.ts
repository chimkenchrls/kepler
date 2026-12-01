export type CountGap = { kind: 'expense' | 'income'; amount: number } | { kind: 'none' };

/** The Entry that makes Kepler's balance match the counted money (centavos in, centavos out). */
export function countGap(expected: number, counted: number): CountGap {
  if (counted < expected) return { kind: 'expense', amount: expected - counted };
  if (counted > expected) return { kind: 'income', amount: counted - expected };
  return { kind: 'none' };
}
