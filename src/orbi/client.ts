import type { Refusal } from './protocol';

type Path = '/chat' | '/home-line' | '/read';
export type Post = <T>(path: Path, body: unknown) => Promise<{ ok: true; data: T } | { ok: false; text: string }>;

const TIMEOUT_MS = 30000;
const READ_TIMEOUT_MS = 90000; // a photo on slow mobile data takes a while to upload

export function makePost(installId: string): Post {
  return async <T>(path: Path, body: unknown) => {
    const base = process.env.EXPO_PUBLIC_ORBI_URL;
    if (!base) return { ok: false as const, text: "Orbi isn't set up yet." };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), path === '/read' ? READ_TIMEOUT_MS : TIMEOUT_MS);
    try {
      const res = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-install-id': installId },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (res.ok) return { ok: true as const, data: (await res.json()) as T };
      const refusal = (await res.json().catch(() => null)) as Refusal | null;
      return { ok: false as const, text: refusal?.text ?? 'Something went wrong on my side. Try again in a bit.' };
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return { ok: false as const, text: 'Orbi is taking too long. Try again?' };
      return { ok: false as const, text: "I can't reach my server. Is it running, and are you on the same Wi-Fi?" };
    } finally {
      clearTimeout(timer);
    }
  };
}
