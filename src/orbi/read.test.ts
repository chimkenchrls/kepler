import type { Post } from './client';
import { photoMessage, readMedia, UNREADABLE } from './read';

const media = { kind: 'voice' as const, mimeType: 'audio/m4a', data: 'AAAA' };
const fakePost = (response: { ok: true; data: unknown } | { ok: false; text: string }) => jest.fn(async () => response) as unknown as Post & jest.Mock;

describe('readMedia', () => {
  it('returns the text the server read', async () => {
    const post = fakePost({ ok: true, data: { text: 'pamasahe 40' } });
    expect(await readMedia(post, media)).toEqual({ ok: true, text: 'pamasahe 40' });
    expect(post).toHaveBeenCalledWith('/read', media);
  });
  it('says it could not make it out when the text is empty', async () => {
    expect(await readMedia(fakePost({ ok: true, data: { text: '' } }), media)).toEqual({ ok: false, text: UNREADABLE });
  });
  it('passes failures through', async () => {
    const failure = { ok: false as const, text: 'Whoa, slow down a little. Try again in a minute.' };
    expect(await readMedia(fakePost(failure), media)).toEqual(failure);
  });
});

describe('photoMessage', () => {
  it('builds the photo message with and without a caption', () => {
    expect(photoMessage('GCash payment: ₱250 to Jollibee, 2026-12-04', '')).toBe('[Photo] GCash payment: ₱250 to Jollibee, 2026-12-04');
    expect(photoMessage('Receipt: ₱1,240 at SM', '  half nito kay Mama ')).toBe('[Photo] Receipt: ₱1,240 at SM\nNote from me: half nito kay Mama');
  });
});
