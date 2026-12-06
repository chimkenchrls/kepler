import { Firestore } from '@google-cloud/firestore';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { geminiModel } from './gemini.ts';
import { firestoreStore } from './firestoreStore.ts';
import { createLimits, memoryStore } from './limits.ts';

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY is missing. Copy server/.env.example to server/.env and paste your key there.');
  process.exit(1);
}

// On Cloud Run (K_SERVICE is set) counts are shared in Firestore; locally they live in memory and reset on restart.
const store = process.env.K_SERVICE ? firestoreStore(new Firestore(), () => new Date()) : memoryStore();
const limits = createLimits(store, () => new Date());
const app = createApp({ model: geminiModel(process.env.GEMINI_MODEL ?? 'gemini-3.8-flash', limits.spend), limits });
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' });
console.log(`Orbi server listening on port ${port}`);
