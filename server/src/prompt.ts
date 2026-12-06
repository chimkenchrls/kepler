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
No investment advice.
A message starting with [Photo] is Kepler's reading of a payment screen or receipt the user scanned; propose one entry for its total.
GCash or Maya payment: that Account. Paper receipt with no payment method: Cash. Card: the user's bank Account if there is exactly one, else the closest Account name.
Money in: income to that Account. Money moved between two of the user's own Accounts (Cash In from a bank, a transfer to their own GCash): a transfer, with the fee if shown. Money sent to another person: an expense.
Use the date from the photo when there is one, else today.`;

// /read: one voice note or photo to text. Its own tool, since the model wrapper forces a tool call.
export const READ_TOOL: Tool = {
  type: 'function',
  name: 'read',
  description: 'Give what you heard or read. Empty text if nothing usable.',
  parameters: { type: 'object', properties: { text: str }, required: ['text'] },
};

export const READ_VOICE = `Write down exactly what was said in this voice note, keeping Taglish as spoken.
Write number words as digits ("pamasahe kwarenta" becomes "pamasahe 40").
Don't answer, translate or add anything. Give empty text for silence or noise.`;

export const READ_PHOTO = `Describe this payment screen or receipt in one line: what it is (GCash payment, Maya payment, received money, Send Money, Cash In, bank transfer, receipt), which way the money went (out, in, or moved), the other side (who was paid, who sent it, or the source and destination app or bank), the total, any fee, the date as YYYY-MM-DD if shown, and the payment method if shown (GCash, Maya, a bank's name, card, cash).
Give the total only, not line items.
Give empty text if it isn't a payment screen or receipt, or can't be read.`;
