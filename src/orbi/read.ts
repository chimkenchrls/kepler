import type { Post } from './client';
import type { ReadRequest, ReadResponse } from './protocol';

export const UNREADABLE = "I couldn't make that out. Try again?";

/** Turns a voice note or photo into text through the server. Empty text means nothing usable. */
export async function readMedia(post: Post, media: ReadRequest): Promise<{ ok: true; text: string } | { ok: false; text: string }> {
  const res = await post<ReadResponse>('/read', media);
  if (!res.ok) return res;
  return res.data.text ? { ok: true, text: res.data.text } : { ok: false, text: UNREADABLE };
}

/** What gets sent to the chat for a photo: Orbi's reading, plus the user's caption if any. */
export function photoMessage(reading: string, caption: string): string {
  const note = caption.trim();
  return `[Photo] ${reading}` + (note ? `\nNote from me: ${note}` : '');
}
