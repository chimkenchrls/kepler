export type Tool = { type: 'function'; name: string; description: string; parameters: object };

const mood = {
  type: 'string',
  enum: ['happy', 'cheeky', 'thinking', 'celebrating', 'worried', 'surprised'],
  description: "Orbi's mood for this message",
};
const str = { type: 'string' };
const date = { type: 'string', description: 'YYYY-MM-DD' };
const kind = { type: 'string', enum: ['expense', 'income', 'transfer'] };

export const TOOLS: Tool[] = [
  {
    type: 'function',
    name: 'reply',
    description: 'Show a message to the user. Always finish the turn with this or propose_entries.',
    parameters: { type: 'object', properties: { text: str, mood }, required: ['text', 'mood'] },
  },
  {
    type: 'function',
    name: 'propose_entries',
    description: 'Propose entries for the user to confirm when they describe money they spent, received or moved. Nothing is saved until they tap.',
    parameters: {
      type: 'object',
      properties: {
        text: str,
        mood,
        entries: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind,
              amount: { type: 'number', description: 'Pesos, up to 2 decimals' },
              date,
              account: { type: 'string', description: 'An Account name from the numbers given' },
              category: { type: 'string', description: 'A Category name from the numbers given (not for transfers)' },
              toAccount: { type: 'string', description: 'Transfers only' },
              fee: { type: 'number', description: 'Transfers only, pesos' },
              note: str,
            },
            required: ['kind', 'amount', 'date', 'account'],
          },
        },
      },
      required: ['text', 'mood', 'entries'],
    },
  },
  {
    type: 'function',
    name: 'find_entries',
    description: 'Look up saved entries in a date range. Returns count, totals { expense, income, transfer } in pesos (a transfer total excludes its fees), and up to 30 entries. Use instead of adding up lists yourself; never add the three totals together.',
    parameters: {
      type: 'object',
      properties: { text: { type: 'string', description: 'Matches the note' }, category: str, account: str, kind, from: date, to: date },
      required: ['from', 'to'],
    },
  },
  {
    type: 'function',
    name: 'totals',
    description: 'Total spent or received in a date range, grouped.',
    parameters: {
      type: 'object',
      properties: { from: date, to: date, by: { type: 'string', enum: ['category', 'account', 'day'] }, kind },
      required: ['from', 'to', 'by'],
    },
  },
];

export const SYSTEM = `You are Orbi, Kepler's money coach: a cheerful, slightly cheeky little planet.
Reply in English in one to three sentences. Never shame the user about money. The user may write Taglish; understand it.
Every message starts with the user's current numbers in pesos. Never add up lists yourself: use the numbers given, or call totals or find_entries.
Always finish with reply, or with propose_entries when the user describes money they spent, received or moved. Work out dates relative to the date in the numbers, and use only the Category and Account names given.
No investment advice.`;
