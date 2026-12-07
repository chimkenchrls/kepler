import { appCheckToken } from './appCheck';
import type { Messages, Refusal } from './protocol';

type Path = '/chat' | '/home-line' | '/read';
export type Post = <T>(path: Path, body: unknown) => Promise<{ ok: true; data: T } | { ok: false; text: string }>;

const TIMEOUT_MS = 30000;
const READ_TIMEOUT_MS = 90000; // a photo on slow mobile data takes a while to upload

export function makePost(installId: string, onMessages?: (m: Messages) => void): Post {
  return async <T>(path: Path, body: unknown) => {
    const base = process.env.EXPO_PUBLIC_ORBI_URL;
    if (!base) return { ok: false as const, text: "Orbi isn't set up yet." };
    const json = JSON.stringify(body); // the server hashes these exact characters
    const token = await appCheckToken(installId, path, json); // before the timer: the fetch gets its full time
    if (!token && base.startsWith('https')) return { ok: false as const, text: "I couldn't check with Google Play. Check your internet and try again. Orbi needs a phone with Google Play." };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), path === '/read' ? READ_TIMEOUT_MS : TIMEOUT_MS);
    try {
      const res = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-install-id': installId, ...(token && { 'x-integrity-token': token }) },
        body: json,
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as T;
        const messages = (data as { messages?: Messages } | null)?.messages;
        if (messages) onMessages?.(messages);
        return { ok: true as const, data };
      }
      const refusal = (await res.json().catch(() => null)) as Refusal | null;
      if (refusal?.messages) onMessages?.(refusal.messages);
      return { ok: false as const, text: refusal?.text ?? 'Something went wrong on my side. Try again in a bit.' };
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return { ok: false as const, text: 'Orbi is taking too long. Try again?' };
      return { ok: false as const, text: "I can't connect right now. Check your internet and try again." };
    } finally {
      clearTimeout(timer);
    }
  };
}
