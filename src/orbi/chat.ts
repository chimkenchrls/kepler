import type { Post } from './client';
import type { ChatRequest, ChatResponse, LookupCall, LookupResult, Mood, ProposedEntry, Summary, Turn } from './protocol';

export type { Post };

const MAX_LOOKUP_ROUNDS = 4;

type Sent =
  | { ok: true; history: unknown[]; turn: Exclude<Turn, { type: 'lookup' }> }
  | { ok: false; text: string };

/** Sends one message; answers Orbi's look-ups from the local data and posts again until it replies or proposes. */
export async function sendToOrbi(
  deps: { post: Post; runLookup: (c: LookupCall) => Promise<LookupResult> },
  history: unknown[],
  summary: Summary,
  message: string,
): Promise<Sent> {
  let body: ChatRequest = { history, summary, message };
  for (let round = 0; ; round++) {
    const res = await deps.post<ChatResponse>('/chat', body);
    if (!res.ok) return res;
    const { turn } = res.data;
    if (turn.type !== 'lookup') return { ok: true, history: res.data.history, turn };
    if (round === MAX_LOOKUP_ROUNDS) break;
    const results = await Promise.all(turn.calls.map((c) => deps.runLookup(c)));
    body = { history: res.data.history, summary, results };
  }
  return { ok: true, history, turn: { type: 'reply', mood: 'worried', text: 'I got lost in my own orbit. Can you ask that another way?' } };
}

export type ChatMessage = { from: 'you' | 'orbi'; text: string; mood?: Mood; entries?: ProposedEntry[] };

/** What the chat shows for a finished send: Orbi's reply or proposal, or a worried line on failure. */
export function toMessage(sent: Sent): ChatMessage {
  if (!sent.ok) return { from: 'orbi', mood: 'worried', text: sent.text };
  const { turn } = sent;
  return turn.type === 'propose'
    ? { from: 'orbi', mood: turn.mood, text: turn.text, entries: turn.entries }
    : { from: 'orbi', mood: turn.mood, text: turn.text };
}
