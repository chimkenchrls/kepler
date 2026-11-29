/** An Account's money totals in centavos, summed by the database. */
export type AccountTotals = {
  startingBalance: number;
  income: number;
  expenses: number;
  transfersIn: number;
  transfersOut: number;
  fees: number; // Fees on Transfers out of this Account
};

/** What the Account holds now. It may go negative, which hints at a missing Entry. */
export function currentBalance(t: AccountTotals): number {
  return t.startingBalance + t.income - t.expenses + t.transfersIn - t.transfersOut - t.fees;
}
