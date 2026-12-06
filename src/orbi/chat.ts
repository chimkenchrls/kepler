import type { Post } from './client';
import type { ChatRequest, ChatResponse, LookupCall, LookupResult, Mood, ProposedEntry, Summary, Turn } from './protocol';

export type { Post };

const MAX_LOOKUP_ROUNDS = 4;

const MAX_HISTORY = 120; // the server refuses more than 200 steps, and one send adds a few

/** Drops the oldest steps once the chat is long, cutting only where a user message starts so call/result pairs stay intact. */
export function trimHistory(history: unknown[], max = MAX_HISTORY): unknown[] {
  if (history.length <= max) return history;
  const starts = (i: number) => (history[i] as { type?: string })?.type === 'user_input';
  let cut = history.length - max;
  while (cut < history.length && !starts(cut)) cut++;
  if (cut === history.length) cut = history.findLastIndex((_, i) => starts(i)); // one turn longer than max: keep the latest
  return cut > 0 ? history.slice(cut) : history;
}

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

export type ChatMessage = { from: 'you' | 'orbi'; text: string; mood?: Mood; entries?: ProposedEntry[]; image?: string }; // image: a local file URI

/** What the chat shows for a finished send: Orbi's reply or proposal, or a worried line on failure. */
export function toMessage(sent: Sent): ChatMessage {
  if (!sent.ok) return { from: 'orbi', mood: 'worried', text: sent.text };
  const { turn } = sent;
  return turn.type === 'propose'
    ? { from: 'orbi', mood: turn.mood, text: turn.text, entries: turn.entries }
    : { from: 'orbi', mood: turn.mood, text: turn.text };
}
