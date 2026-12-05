import { makePost } from './client';

describe('makePost', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => { process.env.EXPO_PUBLIC_ORBI_URL = 'http://orbi.test'; });
  afterEach(() => { globalThis.fetch = realFetch; });

  it('says Orbi is slow on a timeout, not that the server is unreachable', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' })) as never;
    expect(await makePost('id')('/chat', {})).toEqual({ ok: false, text: 'Orbi is taking too long. Try again?' });
  });
  it('keeps the Wi-Fi message for other network failures', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed')) as never;
    expect(await makePost('id')('/chat', {})).toMatchObject({ ok: false, text: expect.stringContaining('Wi-Fi') });
  });
});
