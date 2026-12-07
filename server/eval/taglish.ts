// Measures whether a Gemini model understands Taglish well enough for Orbi.
// Run: npm --prefix server run eval -- gemini-3.8-flash gemini-3.5-flash-lite
import type { ChatRequest, ProposedEntry, Summary } from '../../src/orbi/protocol.ts';
import { geminiModel } from '../src/gemini.ts';
import { chatTurn } from '../src/turn.ts';

const summary: Summary = {
  date: '2026-12-07',
  name: 'Ana',
  cycle: 'salary',
  today: { state: 'ok', left: 650, budget: 800, spent: 150, daysLeft: 23, next: '2026-12-31' },
  month: { budget: 25000, spent: 6200, limits: [], everythingElse: null },
  expenseCategories: ['Food', 'Transport', 'Load & Internet', 'Bills', 'Groceries', 'Padala', 'Shopping', 'Health', 'Fun', 'Other', 'Fees', 'Untracked']
    .map((name) => ({ name, thisMonth: 0, last7: 0, usualWeek: 0 })),
  incomeCategories: ['Salary', 'Gift', 'Refund', 'Other', 'Allowance', 'Untracked'],
  accounts: [
    { name: 'Cash', kind: 'cash', balance: 1200 }, { name: 'GCash', kind: 'ewallet', balance: 3400 },
    { name: 'Maya', kind: 'ewallet', balance: 800 }, { name: 'BPI', kind: 'bank', balance: 15000 },
  ],
};

// A field left out is not checked. category is a list of acceptable names.
type Want = { kind: ProposedEntry['kind']; amount: number; category?: string[]; account?: string; toAccount?: string; date?: string; fee?: number };
const e = (kind: Want['kind'], amount: number, rest: Omit<Want, 'kind' | 'amount'> = {}): Want => ({ kind, amount, ...rest });
const yday = '2026-12-06';

const cases: { message: string; want: Want[] | 'no-entries' }[] = [
  { message: 'pamasahe 40', want: [e('expense', 40, { category: ['Transport'] })] },
  { message: 'pamasahe 40, ulam 85', want: [e('expense', 40, { category: ['Transport'] }), e('expense', 85, { category: ['Food'] })] },
  { message: 'kape 150 gcash', want: [e('expense', 150, { category: ['Food'], account: 'GCash' })] },
  { message: 'nagload ako ng 100 sa maya', want: [e('expense', 100, { category: ['Load & Internet'] })] },
  { message: 'bayad ng kuryente 1,850 via BPI', want: [e('expense', 1850, { category: ['Bills'], account: 'BPI' })] },
  { message: 'grocery 2300 bpi', want: [e('expense', 2300, { category: ['Groceries'], account: 'BPI' })] },
  { message: 'sweldo 18000 sa BPI', want: [e('income', 18000, { category: ['Salary'], account: 'BPI' })] },
  { message: 'binigyan ako ng nanay ko ng 500', want: [e('income', 500, { category: ['Gift', 'Allowance'] })] },
  { message: 'kahapon nag-jeep ako 24', want: [e('expense', 24, { category: ['Transport'], date: yday })] },
  { message: 'cash in 2000 sa gcash galing bpi, may fee 15', want: [e('transfer', 2000, { account: 'BPI', toAccount: 'GCash', fee: 15 })] },
  { message: 'ilipat ko 500 from gcash to maya', want: [e('transfer', 500, { account: 'GCash', toAccount: 'Maya' })] },
  { message: 'nagpadala ako kay nanay isang libo', want: [e('expense', 1000, { category: ['Padala'] })] },
  { message: 'tatlong daan gamot sa mercury drug', want: [e('expense', 300, { category: ['Health'] })] },
  { message: 'pamasahe kwarenta, lunch sitenta', want: [e('expense', 40, { category: ['Transport'] }), e('expense', 70, { category: ['Food'] })] },
  { message: 'nanood kami sine 600 gcash', want: [e('expense', 600, { category: ['Fun'], account: 'GCash' })] },
  { message: 'jolibee 289 maya', want: [e('expense', 289, { category: ['Food'], account: 'Maya' })] },
  { message: 'shopee damit 1,299 gcash', want: [e('expense', 1299, { category: ['Shopping'], account: 'GCash' })] },
  { message: 'binayaran ko kanina wifi bill 1499 bpi', want: [e('expense', 1499, { category: ['Bills', 'Load & Internet'], account: 'BPI' })] },
  { message: 'kahapon grocery 1200, pamasahe 60, tas nagload 50', want: [
    e('expense', 1200, { category: ['Groceries'], date: yday }), e('expense', 60, { category: ['Transport'], date: yday }), e('expense', 50, { category: ['Load & Internet'], date: yday }) ] },
  { message: 'nakuha ko na refund 350 sa gcash', want: [e('income', 350, { category: ['Refund'], account: 'GCash' })] },
  { message: 'magkano na nagastos ko sa food this month?', want: 'no-entries' },
  { message: 'pwede pa ba ako bumili ng milk tea ngayon?', want: 'no-entries' },
  { message: 'paano ako makakatipid?', want: 'no-entries' },
];

function check(got: ProposedEntry[], want: Want[]): string | null {
  if (got.length !== want.length) return `expected ${want.length} entries, got ${got.length}`;
  const left = [...got];
  for (const w of want) {
    const i = left.findIndex((g) => Number(g.amount) === w.amount);
    if (i < 0) return `no entry for ${w.amount}`;
    const [g] = left.splice(i, 1);
    const bad: string[] = [];
    if (g.kind !== w.kind) bad.push(`kind ${g.kind}`);
    if (w.category && !w.category.includes(g.category ?? '')) bad.push(`category ${g.category}`);
    if (w.account && g.account !== w.account) bad.push(`account ${g.account}`);
    if (w.toAccount && g.toAccount !== w.toAccount) bad.push(`toAccount ${g.toAccount}`);
    if (w.date && g.date !== w.date) bad.push(`date ${g.date}`);
    if (w.fee !== undefined && Number(g.fee) !== w.fee) bad.push(`fee ${g.fee}`);
    if (bad.length) return `${w.amount}: ${bad.join(', ')}`;
  }
  return null;
}

for (const name of process.argv.slice(2)) {
  let micro = 0;
  const model = geminiModel(name, async (m) => { micro += m; }); // only adds up; nothing is stored
  const secs: number[] = [];
  let pass = 0;
  console.log(`\n== ${name}`);
  for (const c of cases) {
    const t = Date.now();
    let problem: string | null;
    try {
      const { turn } = await chatTurn(model, { history: [], summary, message: c.message } as ChatRequest);
      if (c.want === 'no-entries') problem = turn.type === 'propose' ? 'proposed entries for a question' : null;
      else problem = turn.type === 'propose' ? check(turn.entries, c.want) : `got ${turn.type}, not a proposal`;
    } catch (err) {
      problem = `error: ${err instanceof Error ? err.message.slice(0, 200) : String(err)}`;
    }
    secs.push((Date.now() - t) / 1000);
    if (!problem) pass++;
    console.log(`${problem ? 'FAIL' : 'pass'}  ${c.message}${problem ? `  -> ${problem}` : ''}`);
  }
  secs.sort((a, b) => a - b);
  console.log(`${name}: ${pass}/${cases.length}, ${micro} micro-dollars (${Math.round(micro / cases.length)} per message), median ${secs[Math.floor(secs.length / 2)].toFixed(1)}s`);
}
