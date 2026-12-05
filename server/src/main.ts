import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { geminiModel } from './gemini.ts';
import { createLimits, memoryStore } from './limits.ts';

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY is missing. Copy server/.env.example to server/.env and paste your key there.');
  process.exit(1);
}

// shortcut: counts live in memory and reset on restart; swap in a shared store before running several instances.
const app = createApp({ model: geminiModel(), limits: createLimits(memoryStore(), () => new Date()) });
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' });
console.log(`Orbi server listening on port ${port}`);
