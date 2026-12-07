import { appCheckToken } from './appCheck';
import { makePost } from './client';

jest.mock('./appCheck', () => ({ appCheckToken: jest.fn() }));
const mockToken = appCheckToken as jest.Mock;

describe('makePost', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => { mockToken.mockResolvedValue('tok'); process.env.EXPO_PUBLIC_ORBI_URL = 'http://orbi.test'; });
  afterEach(() => { globalThis.fetch = realFetch; });

  it('says Orbi is slow on a timeout, not that the server is unreachable', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' })) as never;
    expect(await makePost('id')('/chat', {})).toEqual({ ok: false, text: 'Orbi is taking too long. Try again?' });
  });
  it('says to check the internet for other network failures', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed')) as never;
    expect(await makePost('id')('/chat', {})).toMatchObject({ ok: false, text: "I can't connect right now. Check your internet and try again." });
  });
  it('gives /read 90 seconds before timing out', async () => {
    jest.useFakeTimers();
    try {
      globalThis.fetch = jest.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      })) as never;
      let result: unknown;
      makePost('id')('/read', {}).then(r => { result = r; });
      await jest.advanceTimersByTimeAsync(30_000);
      expect(result).toBeUndefined();
      await jest.advanceTimersByTimeAsync(60_000);
      expect(result).toEqual({ ok: false, text: 'Orbi is taking too long. Try again?' });
    } finally {
      jest.useRealTimers();
    }
  });

  const reply = (ok: boolean, json: unknown) => jest.fn().mockResolvedValue({ ok, json: async () => json }) as never;

  it('sends the exact text it hashed, with the token header', async () => {
    globalThis.fetch = reply(true, {});
    await makePost('id')('/chat', { a: 1 });
    expect(mockToken).toHaveBeenCalledWith('id', '/chat', '{"a":1}');
    const init = (globalThis.fetch as jest.Mock).mock.calls[0][1];
    expect(init.body).toBe('{"a":1}');
    expect(init.headers['x-integrity-token']).toBe('tok');
  });
  it('refuses without fetching when there is no token and the server is https', async () => {
    mockToken.mockResolvedValue(null);
    process.env.EXPO_PUBLIC_ORBI_URL = 'https://orbi.test';
    globalThis.fetch = jest.fn() as never;
    expect(await makePost('id')('/chat', {})).toEqual({ ok: false, text: "I couldn't check with Google Play. Check your internet and try again. Orbi needs a phone with Google Play." });
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
  it('still sends, without the header, when there is no token', async () => {
    mockToken.mockResolvedValue(null);
    globalThis.fetch = reply(true, {});
    await makePost('id')('/chat', {});
    expect((globalThis.fetch as jest.Mock).mock.calls[0][1].headers).not.toHaveProperty('x-integrity-token');
  });
  it('passes on messages from a reply and from a refusal', async () => {
    const onMessages = jest.fn();
    globalThis.fetch = reply(true, { messages: { left: 4, of: 30 } });
    await makePost('id', onMessages)('/chat', {});
    globalThis.fetch = reply(false, { text: 'No more', messages: { left: 0, of: 30 } });
    expect(await makePost('id', onMessages)('/chat', {})).toEqual({ ok: false, text: 'No more' });
    expect(onMessages).toHaveBeenNthCalledWith(1, { left: 4, of: 30 });
    expect(onMessages).toHaveBeenNthCalledWith(2, { left: 0, of: 30 });
  });
});
