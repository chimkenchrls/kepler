/** An Account's money totals in centavos, summed by the database. #16 adds Income and Transfers. */
export type AccountTotals = {
  startingBalance: number;
  expenses: number;
};

/** What the Account holds now. It may go negative, which hints at a missing Entry. */
export function currentBalance({ startingBalance, expenses }: AccountTotals): number {
  return startingBalance - expenses;
}
