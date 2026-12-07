import { Firestore } from '@google-cloud/firestore';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { geminiModel } from './gemini.ts';
import { firestoreStore } from './firestoreStore.ts';
import { createAppCheck, googleDecode } from './appCheck.ts';
import { createLimits, memoryStore } from './limits.ts';

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY is missing. Copy server/.env.example to server/.env and paste your key there.');
  process.exit(1);
}

const guarded = Boolean(process.env.K_SERVICE) || process.env.NODE_ENV === 'production';
const certs = (process.env.ORBI_APP_CERTS ?? '').split(',').map((c) => c.trim()).filter(Boolean);
if (guarded && !certs.length) {
  console.error('ORBI_APP_CERTS is missing. Set it to the app signing certificate (base64url SHA-256), comma-separated.');
  process.exit(1);
}

// On Cloud Run (K_SERVICE is set) counts are shared in Firestore; locally they live in memory and reset on restart.
const store = process.env.K_SERVICE ? firestoreStore(new Firestore(), () => new Date()) : memoryStore();
const limits = createLimits(store, () => new Date());
const app = createApp({
  model: geminiModel(process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite', limits.spend),
  limits,
  // Locally there is no Google to ask, so every request passes. Never skipped on Cloud Run or in production.
  appCheck: guarded ? createAppCheck(googleDecode(), certs, () => new Date()) : async () => true,
});
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' });
console.log(`Orbi server listening on port ${port}`);
