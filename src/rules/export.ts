import type { EntryRow } from '../db/entries';

// Whole-number maths, so no float error creeps into the pesos.
const pesos = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const field = (s: string | null) => {
  const v = s ?? '';
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};
const line = (cells: (string | null)[]) => cells.map(field).join(',');

/** A Transfer's fee gets its own Expense row under Fees, so a Sheets pivot by Category matches Where it went. */
export function entriesToCsv(entries: readonly EntryRow[], feesName: string): string {
  const lines = ['Date,Type,Amount,Category,Account,To account,Note'];
  for (const e of entries) {
    const type = e.kind === 'expense' ? 'Expense' : e.kind === 'income' ? 'Income' : 'Transfer';
    lines.push(line([e.date, type, pesos(e.amount), e.categoryName, e.accountName, e.toAccountName, e.note]));
    if (e.kind === 'transfer' && e.fee) {
      lines.push(line([e.date, 'Expense', pesos(e.fee), feesName, e.accountName, null, `Fee on transfer to ${e.toAccountName}`]));
    }
  }
  return lines.join('\r\n');
}
