import { isFuture } from './dates';
import { parseAmount } from './money';

// Only the Expense kind for now: #16 adds Income and Transfer as more members of these unions.

/** What the add/edit form holds while the user types. */
export type EntryForm = {
  kind: 'expense';
  amountText: string;
  date: string; // YYYY-MM-DD
  categoryId: string | null;
  accountId: string | null;
  note: string;
};

/** An Entry that passed every rule, ready to save. */
export type ValidEntry = {
  kind: 'expense';
  amount: number; // centavos
  date: string;
  categoryId: string;
  accountId: string;
  note: string | null;
};

/** The Save rules, the same for adding and editing (#17 reuses this). */
export function validateEntry(form: EntryForm, todayDate: string): { ok: true; entry: ValidEntry } | { ok: false; error: string } {
  const amount = parseAmount(form.amountText);
  if (!amount.ok) return { ok: false, error: amount.error };
  if (isFuture(form.date, todayDate)) return { ok: false, error: 'The date can’t be in the future.' };
  if (!form.categoryId) return { ok: false, error: 'Pick a Category.' };
  if (!form.accountId) return { ok: false, error: 'Pick an Account.' };
  return {
    ok: true,
    entry: {
      kind: 'expense',
      amount: amount.centavos,
      date: form.date,
      categoryId: form.categoryId,
      accountId: form.accountId,
      note: form.note.trim() || null,
    },
  };
}
