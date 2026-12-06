import type { ChatRequest, ChatResponse, HomeLineResponse, LookupCall, Mood, ProposedEntry, Summary, Turn } from '../../src/orbi/protocol.ts';
import { SYSTEM, TOOLS } from './prompt.ts';
import type { Tool } from './prompt.ts';

export type { Tool };
export type Step = { type: string; [k: string]: unknown };
export type Model = (req: { input: Step[]; system: string; tools: Tool[] }) => Promise<{ steps: Step[] }>;

const MOODS: Mood[] = ['happy', 'cheeky', 'thinking', 'celebrating', 'worried', 'surprised'];
const SHOWN = new Set(['reply', 'propose_entries']);
const LOOKUPS = new Set(['find_entries', 'totals']);

type Call = { id: string; name: string; arguments: Record<string, unknown> };

const result = (name: string, callId: string, text: string): Step => ({
  type: 'function_result', name, call_id: callId, result: [{ type: 'text', text }],
});
const unknownResult = (c: Call) => result(c.name, c.id, '{"error":"unknown function"}');
const mood = (m: unknown): Mood => (MOODS.includes(m as Mood) ? (m as Mood) : 'happy');

export async function chatTurn(model: Model, req: ChatRequest): Promise<Omit<ChatResponse, 'messages'>> {
  const fresh: Step[] = [];
  if (req.message) {
    const text = 'Numbers now (pesos): ' + JSON.stringify(req.summary) + '\n\n' + req.message;
    fresh.push({ type: 'user_input', content: [{ type: 'text', text }] });
  }
  for (const r of req.results ?? []) fresh.push(result(r.name, r.callId, JSON.stringify(r.result)));

  let input = [...(req.history as Step[]), ...fresh];
  for (let attempt = 0; ; attempt++) {
    const { steps } = await model({ input, system: SYSTEM, tools: TOOLS });
    const next = [...input, ...steps];
    const calls = steps.filter((s) => s.type === 'function_call') as unknown as Call[];

    const shown = calls.find((c) => SHOWN.has(c.name));
    if (shown) {
      const a = shown.arguments ?? {};
      const entries = Array.isArray(a.entries) ? (a.entries as ProposedEntry[]) : [];
      const base = { text: String(a.text ?? '').trim() || 'Hmm, I lost my words. Try again?', mood: mood(a.mood) };
      const turn: Turn = shown.name === 'propose_entries' && entries.length > 0
        ? { type: 'propose', ...base, entries }
        : { type: 'reply', ...base };
      return { history: [...next, ...calls.map((c) => result(c.name, c.id, 'shown to the user'))], turn };
    }

    const lookups = calls.filter((c) => LOOKUPS.has(c.name));
    if (lookups.length > 0) {
      const turn: Turn = {
        type: 'lookup',
        calls: lookups.map((c): LookupCall => ({ callId: c.id, name: c.name as LookupCall['name'], args: c.arguments ?? {} })),
      };
      // Every call needs an answer in history; the app only answers the lookups.
      const unknown = calls.filter((c) => !LOOKUPS.has(c.name)).map(unknownResult);
      return { history: [...next, ...unknown], turn };
    }

    if (calls.length > 0 && attempt === 0) {
      input = [...next, ...calls.map(unknownResult)];
      continue;
    }

    const text = steps
      .filter((s) => s.type === 'model_output')
      .flatMap((s) => (s.content as { text?: string }[]) ?? [])
      .map((c) => c.text ?? '')
      .join('');
    return { history: [...next, ...calls.map(unknownResult)], turn: { type: 'reply', text: text || 'Sorry, I lost my train of thought.', mood: 'happy' } };
  }
}

export async function homeLine(model: Model, summary: Summary): Promise<HomeLineResponse> {
  const text = 'Numbers now (pesos): ' + JSON.stringify(summary) + '\n\nGive one short line for the Home screen about today, using reply.';
  const { steps } = await model({
    input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
    system: SYSTEM,
    tools: TOOLS.filter((t) => t.name === 'reply'),
  });
  const c = steps.find((s) => s.type === 'function_call' && s.name === 'reply') as unknown as Call | undefined;
  const line = String(c?.arguments?.text ?? '').trim();
  if (!line) throw new Error('empty home line');
  return { text: line, mood: mood(c?.arguments?.mood) };
}
