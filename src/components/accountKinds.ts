import type { AccountKind } from '../db/accounts';

// The kind only sets the label (spec story 3).
export const ACCOUNT_KINDS: Record<AccountKind, { label: string }> = {
  cash: { label: 'Cash' },
  gcash: { label: 'GCash' },
  maya: { label: 'Maya' },
  bank: { label: 'Bank' },
};
