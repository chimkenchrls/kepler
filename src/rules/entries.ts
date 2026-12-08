import { isFuture } from './dates';
import { parseAmount } from './money';

/** What the add/edit form holds while the user types. Fields another kind doesn't use are ignored on Save. */
export type EntryForm = {
  kind: 'expense' | 'income' | 'transfer';
  amountText: string;
  date: string; // YYYY-MM-DD
  categoryId: string | null; // Expense and Income
  accountId: string | null; // the Account, or From for a Transfer
  toAccountId: string | null; // Transfer
  feeText: string; // Transfer, optional
  note: string;
};

/** An Entry that passed every rule, ready to save. */
export type ValidEntry = { amount: number; date: string; accountId: string; note: string | null } & ( // amounts in centavos
  | { kind: 'expense' | 'income'; categoryId: string }
  | { kind: 'transfer'; toAccountId: string; fee: number | null }
);

type Result = { ok: true; entry: ValidEntry } | { ok: false; error: string };

/** The Archived Account and Category IDs, and the edited Entry as saved, whose own Archived items it may keep. */
type ArchivedItems = { archived: ReadonlySet<string>; saved?: Pick<EntryForm, 'accountId' | 'toAccountId' | 'categoryId'> };

/** The Save rules, the same for adding and editing (#17 reuses this). */
export function validateEntry(form: EntryForm, todayDate: string, { archived, saved }: ArchivedItems = { archived: new Set() }): Result {
  const amount = parseAmount(form.amountText);
  if (!amount.ok) return { ok: false, error: amount.error };
  if (isFuture(form.date, todayDate)) return { ok: false, error: 'The date can’t be in the future.' };
  const base = { amount: amount.centavos, date: form.date, note: form.note.trim() || null };
  const isNewlyArchived = (field: 'accountId' | 'toAccountId' | 'categoryId') =>
    form[field] !== null && archived.has(form[field]) && form[field] !== saved?.[field];
  const archivedAccount = { ok: false, error: 'That Account is archived. Pick another one.' } as const;

  if (form.kind !== 'transfer') {
    if (!form.categoryId) return { ok: false, error: 'Pick a Category.' };
    if (!form.accountId) return { ok: false, error: 'Pick an Account.' };
    if (isNewlyArchived('categoryId')) return { ok: false, error: 'That Category is archived. Pick another one.' };
    if (isNewlyArchived('accountId')) return archivedAccount;
    return { ok: true, entry: { ...base, kind: form.kind, categoryId: form.categoryId, accountId: form.accountId } };
  }

  if (!form.accountId) return { ok: false, error: 'Pick a From Account.' };
  if (!form.toAccountId) return { ok: false, error: 'Pick a To Account.' };
  if (form.accountId === form.toAccountId) return { ok: false, error: 'From and To must be different Accounts.' };
  if (isNewlyArchived('accountId') || isNewlyArchived('toAccountId')) return archivedAccount;
  let fee: number | null = null;
  if (form.feeText.trim() !== '') {
    const parsed = parseAmount(form.feeText, { allowZero: true });
    if (!parsed.ok) return { ok: false, error: `Fee: ${parsed.error}` };
    fee = parsed.centavos || null; // ₱0 is no Fee
  }
  return { ok: true, entry: { ...base, kind: 'transfer', accountId: form.accountId, toAccountId: form.toAccountId, fee } };
}

/** Changes the form's kind, keeping what fits: Income's Account and a Transfer's To both receive money. */
export function switchKind(form: EntryForm, kind: EntryForm['kind']): EntryForm {
  if (kind === form.kind) return form;
  let accountId = form.accountId;
  let toAccountId: string | null = null;
  if (form.kind === 'income' && kind === 'transfer') [accountId, toAccountId] = [null, form.accountId];
  if (form.kind === 'transfer' && kind === 'income') accountId = form.toAccountId;
  // Categories differ per kind, and only a Transfer has a Fee.
  return { ...form, kind, accountId, toAccountId, categoryId: null, feeText: '' };
}
