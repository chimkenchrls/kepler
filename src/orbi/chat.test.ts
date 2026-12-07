import type { ChatResponse, LookupCall, ProposedEntry, Summary } from './protocol';
import { sendToOrbi, toMessage, trimHistory, type Post } from './chat';

const summary = {} as Summary;
const call: LookupCall = { callId: 'c1', name: 'totals', args: {} };
const reply = (text: string): ChatResponse => ({ history: [text], messages: { left: 29, of: 30 }, turn: { type: 'reply', mood: 'happy', text } });
const lookup: ChatResponse = { history: ['l'], messages: { left: 29, of: 30 }, turn: { type: 'lookup', calls: [call] } };

const fakePost = (...responses: ({ ok: true; data: ChatResponse } | { ok: false; text: string })[]) => {
  const bodies: any[] = [];
  const post = (async (_path: string, body: unknown) => {
    bodies.push(body);
    return responses.shift() ?? { ok: true, data: lookup };
  }) as Post;
  return { post, bodies };
};
const runLookup = jest.fn(async (c: LookupCall) => ({ callId: c.callId, name: c.name, result: { total: 1 } }));

beforeEach(() => runLookup.mockClear());

describe('sendToOrbi', () => {
  test('passes a direct reply through', async () => {
    const { post, bodies } = fakePost({ ok: true, data: reply('hi') });
    const r = await sendToOrbi({ post, runLookup }, [], summary, 'hello');
    expect(r).toEqual({ ok: true, history: ['hi'], turn: { type: 'reply', mood: 'happy', text: 'hi' } });
    expect(bodies[0]).toEqual({ history: [], summary, message: 'hello' });
  });

  test('answers a look-up and posts again with the results', async () => {
    const { post, bodies } = fakePost({ ok: true, data: lookup }, { ok: true, data: reply('done') });
    const r = await sendToOrbi({ post, runLookup }, [], summary, 'how much?');
    expect(runLookup).toHaveBeenCalledWith(call);
    expect(bodies[1]).toEqual({ history: ['l'], summary, results: [{ callId: 'c1', name: 'totals', result: { total: 1 } }] });
    expect(r).toMatchObject({ ok: true, turn: { text: 'done' } });
  });

  test('stops after 4 look-up rounds', async () => {
    const { post } = fakePost();
    const r = await sendToOrbi({ post, runLookup }, [], summary, 'loop');
    expect(runLookup).toHaveBeenCalledTimes(4);
    expect(r).toMatchObject({ ok: true, turn: { type: 'reply', mood: 'worried', text: 'I got lost in my own orbit. Can you ask that another way?' } });
  });

  test('returns a failed post as-is', async () => {
    const { post } = fakePost({ ok: false, text: 'Slow down.' });
    expect(await sendToOrbi({ post, runLookup }, [], summary, 'x')).toEqual({ ok: false, text: 'Slow down.' });
  });
});

describe('toMessage', () => {
  test('a failure is a worried Orbi line', () => {
    expect(toMessage({ ok: false, text: 'no' })).toEqual({ from: 'orbi', mood: 'worried', text: 'no' });
  });
  test('a reply keeps its mood, a proposal keeps its entries', () => {
    const entries = [{ id: 'e' }] as unknown as ProposedEntry[];
    expect(toMessage({ ok: true, history: [], turn: { type: 'reply', mood: 'cheeky', text: 'hi' } })).toEqual({ from: 'orbi', mood: 'cheeky', text: 'hi' });
    expect(toMessage({ ok: true, history: [], turn: { type: 'propose', mood: 'happy', text: 'ok?', entries } })).toEqual({ from: 'orbi', mood: 'happy', text: 'ok?', entries });
  });
});

describe('trimHistory', () => {
  const u = (n: number) => ({ type: 'user_input', n });
  const o = (n: number) => ({ type: 'model_output', n });
  it('leaves a short history alone', () => {
    const h = [u(1), o(2)];
    expect(trimHistory(h, 4)).toBe(h);
  });
  it('cuts from the front at a user_input so call/result pairs stay whole', () => {
    const h = [u(1), o(2), { type: 'function_call' }, { type: 'function_result' }, u(5), o(6), u(7), o(8)];
    expect(trimHistory(h, 3)).toEqual([u(7), o(8)]);
    expect(trimHistory(h, 4)).toEqual([u(5), o(6), u(7), o(8)]);
  });
  it('keeps the last turn when none starts inside the window', () => {
    const h = [u(1), o(2), o(3), o(4), o(5)];
    expect(trimHistory(h, 2)).toEqual(h);
  });
});
