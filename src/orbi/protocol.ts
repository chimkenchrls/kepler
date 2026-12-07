// The app/server contract. Imports nothing, so the server can `import type` it. Amounts are pesos.
export type Mood = 'happy' | 'cheeky' | 'thinking' | 'celebrating' | 'worried' | 'surprised';

export type Summary = {
  date: string;
  name: string | null;
  cycle: 'allowance' | 'salary';
  today:
    | { state: 'ok'; left: number; budget: number; spent: number; daysLeft: number; next: string }
    | { state: 'due' | 'late' | 'empty'; money: number; next: string }
    | { state: 'setup' | 'noPool' };
  month: {
    budget: number | null;
    spent: number;
    limits: { category: string; limit: number; spent: number }[];
    everythingElse: { limit: number; spent: number } | null;
  };
  expenseCategories: { name: string; thisMonth: number; last7: number; usualWeek: number }[];
  incomeCategories: string[];
  accounts: { name: string; kind: string; balance: number }[];
};

export type ProposedEntry = {
  kind: 'expense' | 'income' | 'transfer';
  amount: number;
  date: string;
  account: string;
  category?: string;
  toAccount?: string;
  fee?: number;
  note?: string;
};

export type LookupCall = { callId: string; name: 'find_entries' | 'totals'; args: Record<string, unknown> };
export type LookupResult = { callId: string; name: string; result: unknown };

export type Turn =
  | { type: 'reply'; text: string; mood: Mood }
  | { type: 'propose'; text: string; mood: Mood; entries: ProposedEntry[] }
  | { type: 'lookup'; calls: LookupCall[] };

export type ChatRequest = { history: unknown[]; summary: Summary; message?: string; results?: LookupResult[] };
export type Messages = { left: number; of: number }; // this month's chat messages
export type ChatResponse = { history: unknown[]; turn: Turn; messages: Messages };
export type HomeLineResponse = { text: string; mood: Mood };
export type ReadRequest = { kind: 'voice' | 'photo'; mimeType: string; data: string }; // data is base64
export type ReadResponse = { text: string }; // '' = nothing usable
export type Refusal = { text: string; messages?: Messages }; // body of a 429 or 5xx
