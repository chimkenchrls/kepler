import type { AccountKind } from '../db/accounts';

// The kind only sets the label (spec story 3).
export const ACCOUNT_KINDS: Record<AccountKind, { label: string }> = {
  cash: { label: 'Cash' },
  gcash: { label: 'GCash' },
  maya: { label: 'Maya' },
  bank: { label: 'Bank' },
};

/** The kind to show above an Account's name, or null when it would only repeat the name (GCASH / GCash). */
export function kindAbove({ kind, name }: { kind: AccountKind; name: string }): string | null {
  const { label } = ACCOUNT_KINDS[kind];
  return name.trim().toLowerCase() === label.toLowerCase() ? null : label;
}
