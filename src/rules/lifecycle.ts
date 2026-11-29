import { formatAmount } from './money';

type Removal = { action: 'delete' | 'archive'; refusal: string | null };

type AccountFacts = { name: string; entries: number; balance: number }; // centavos
type CategoryFacts = { name: string; entries: number; builtIn: boolean; activeInList: number };

/** Whether an Account or Category is deleted (no Entries) or archived (has Entries), and why not if refused. */
export function removal(item: AccountFacts | CategoryFacts): Removal {
  const action = item.entries === 0 ? 'delete' : 'archive';
  const refusal = (reason: string | null) => ({ action, refusal: reason }) as const;
  if ('balance' in item) {
    if (action === 'delete') return refusal(null);
    // Archiving hides the Account from totals, so it must hold nothing.
    if (item.balance > 0) return refusal(`${item.name} still holds ${formatAmount(item.balance)}. Bring it to ₱0 first, e.g. with a Transfer.`);
    if (item.balance < 0) return refusal(`${item.name} is at ${formatAmount(item.balance)}. Bring it to ₱0 first, e.g. with an Income.`);
    return refusal(null);
  }
  if (item.builtIn) return refusal(`${item.name} is built in: Transfer Fees count under it, so it always stays.`);
  if (item.activeInList <= 1) return refusal(`${item.name} is the last active Category in this list. Add another one first.`);
  return refusal(null);
}

/**
 * The hint when an Entry uses an Archived Account, or null. Such an Entry locks its amount, Fee, Accounts,
 * kind and Delete, so an Archived Account always stays at ₱0; date, note and Category stay editable.
 */
export function lockHint(entryAccounts: { name: string; archived: boolean }[]): string | null {
  const archived = entryAccounts.find((a) => a.archived);
  return archived ? `${archived.name} is archived. Unarchive it to change this.` : null;
}
