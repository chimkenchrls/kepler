import { Hono } from 'hono';
import type { Context } from 'hono';
import { chatTurn, homeLine } from './turn.ts';
import { readMedia } from './read.ts';
import type { Model } from './turn.ts';
import type { AppCheck } from './appCheck.ts';
import type { createLimits, Kind } from './limits.ts';
import type { ChatRequest, ChatResponse, Messages, ReadRequest, Summary } from '../../src/orbi/protocol.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 200_000;
const READ_TYPES = {
  voice: ['audio/m4a', 'audio/mp4', 'audio/x-m4a', 'audio/aac'],
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
};
const REFUSALS = {
  minute: 'Whoa, slow down a little. Try again in a minute.',
  budgetMonth: "I've used up my budget this month. I'm back on the 1st!",
  budgetDay: "I'm resting for today. Try again tomorrow.",
  messages: "That's all 30 messages for this month. I'm back on the 1st! You can still add entries with +.",
  line: 'One line a day.',
};

const bad = (c: Context, text: string) => c.json({ text }, 400);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function createApp(deps: { model: Model; limits: ReturnType<typeof createLimits>; appCheck: AppCheck }) {
  const app = new Hono();
  app.get('/health', (c) => c.text('ok'));

  // Shared gate: install id, size, JSON, then the rate limits. Never logs bodies.
  const guarded = (kind: (b: Record<string, unknown>) => Kind, run: (body: Record<string, unknown>, messages: Messages) => Promise<unknown> | unknown, check: (b: Record<string, unknown>) => string | null, maxBody = MAX_BODY) =>
    async (c: Context) => {
      const id = c.req.header('x-install-id') ?? '';
      if (!UUID.test(id)) return bad(c, 'Missing or invalid install id.');
      if (Number(c.req.header('content-length')) > maxBody) return bad(c, 'That request is too big.'); // before reading it into memory
      const raw = await c.req.text();
      if (raw.length > maxBody) return bad(c, 'That request is too big.');
      let body: unknown;
      try { body = JSON.parse(raw); } catch { return bad(c, 'That request was not valid JSON.'); }
      if (!isObj(body)) return bad(c, 'That request was not valid.');
      const problem = check(body);
      if (problem) return bad(c, problem);
      try {
        if (!(await deps.appCheck({ token: c.req.header('x-integrity-token') ?? '', installId: id, path: c.req.path, body: raw }))) {
          return c.json({ text: 'Orbi only works in the official Kepler app, on a phone with Google Play.' }, 403);
        }
      } catch (err) {
        console.error('app check failed:', err instanceof Error ? err.message : String(err));
        return c.json({ text: "I can't check the app right now. Try again in a bit." }, 503);
      }
      let started;
      try {
        started = await deps.limits.start(id, kind(body));
      } catch (err) {
        console.error('counting failed:', err instanceof Error ? err.message : String(err));
        return c.json({ text: "I can't count right now. Try again in a bit." }, 503);
      }
      if (!started.ok) return c.json({ text: REFUSALS[started.reason], ...(started.messages && { messages: started.messages }) }, 429);
      try {
        return c.json(await run(body, started.messages) as object);
      } catch (err) {
        console.error('model failed:', err instanceof Error ? err.message : String(err)); // never the request, which holds the user's money
        await started.giveBack().catch((e) => console.error('give back failed:', e instanceof Error ? e.message : String(e)));
        return c.json({ text: "I can't think right now. Try again in a bit." }, 502);
      }
    };

  app.post('/chat', guarded(
    (b) => (b.message ? 'message' : 'lookup'),
    async (b, messages): Promise<ChatResponse> => ({ ...(await chatTurn(deps.model, b as unknown as ChatRequest)), messages }),
    (b) => {
      if (!Array.isArray(b.history) || b.history.length > 200) return 'History is too long.';
      if (!isObj(b.summary)) return 'Missing summary.';
      if (b.message !== undefined && (typeof b.message !== 'string' || b.message.length > 2000)) return 'Message is too long.';
      if (b.results !== undefined && (!Array.isArray(b.results) || b.results.length > 10)) return 'Too many results.';
      return null;
    },
  ));

  app.post('/home-line', guarded(
    () => 'line',
    (b) => homeLine(deps.model, b.summary as Summary),
    (b) => (isObj(b.summary) ? null : 'Missing summary.'),
  ));

  app.post('/read', guarded(
    () => 'read',
    (b) => readMedia(deps.model, b as unknown as ReadRequest),
    (b) => {
      const types = b.kind === 'voice' || b.kind === 'photo' ? READ_TYPES[b.kind] : [];
      if (!types.includes(b.mimeType as string)) return 'I can only read photos and voice notes.';
      if (typeof b.data !== 'string' || !b.data) return 'Missing the photo or voice note.';
      return null;
    },
    10_000_000,
  ));

  return app;
}
