import { Hono } from 'hono';
import type { Context } from 'hono';
import { chatTurn, homeLine } from './turn.ts';
import type { Model } from './turn.ts';
import type { createLimits } from './limits.ts';
import type { ChatRequest, Summary } from '../../src/orbi/protocol.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 200_000;
const LIMIT_TEXT = {
  month: "That's all my chats for this month. I'll be back on the 1st!",
  minute: 'Whoa, slow down a little. Try again in a minute.',
  day: "I'm resting for today. Try again tomorrow.",
};

const bad = (c: Context, text: string) => c.json({ text }, 400);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function createApp(deps: { model: Model; limits: ReturnType<typeof createLimits> }) {
  const app = new Hono();
  app.get('/health', (c) => c.text('ok'));

  // Shared gate: install id, size, JSON, then the rate limits. Never logs bodies.
  const guarded = (run: (body: Record<string, unknown>) => Promise<unknown> | unknown, check: (b: Record<string, unknown>) => string | null) =>
    async (c: Context) => {
      const id = c.req.header('x-install-id') ?? '';
      if (!UUID.test(id)) return bad(c, 'Missing or invalid install id.');
      const raw = await c.req.text();
      if (raw.length > MAX_BODY) return bad(c, 'That request is too big.');
      let body: unknown;
      try { body = JSON.parse(raw); } catch { return bad(c, 'That request was not valid JSON.'); }
      if (!isObj(body)) return bad(c, 'That request was not valid.');
      const problem = check(body);
      if (problem) return bad(c, problem);
      let verdict;
      try {
        verdict = await deps.limits.check(id);
      } catch (err) {
        console.error('counting failed:', err instanceof Error ? err.message : String(err));
        return c.json({ text: "I can't count right now. Try again in a bit." }, 503);
      }
      if (verdict !== 'ok') return c.json({ text: LIMIT_TEXT[verdict] }, 429);
      try {
        return c.json(await run(body) as object);
      } catch (err) {
        console.error('model failed:', err instanceof Error ? err.message : String(err)); // never the request, which holds the user's money
        return c.json({ text: "I can't think right now. Try again in a bit." }, 502);
      }
    };

  app.post('/chat', guarded(
    (b) => chatTurn(deps.model, b as unknown as ChatRequest),
    (b) => {
      if (!Array.isArray(b.history) || b.history.length > 200) return 'History is too long.';
      if (!isObj(b.summary)) return 'Missing summary.';
      if (b.message !== undefined && (typeof b.message !== 'string' || b.message.length > 2000)) return 'Message is too long.';
      if (b.results !== undefined && (!Array.isArray(b.results) || b.results.length > 10)) return 'Too many results.';
      return null;
    },
  ));

  app.post('/home-line', guarded(
    (b) => homeLine(deps.model, b.summary as Summary),
    (b) => (isObj(b.summary) ? null : 'Missing summary.'),
  ));

  return app;
}
