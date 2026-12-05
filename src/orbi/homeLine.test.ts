import { type CachedLine, shouldRefresh } from './homeLine';

const line = (over: Partial<CachedLine> = {}): CachedLine => ({ text: 'hi', mood: 'happy', key: 'a', day: '2026-12-05', count: 1, ...over });

describe('shouldRefresh', () => {
  it('fetches when nothing is cached', () => expect(shouldRefresh(null, 'a', '2026-12-05')).toBe(true));
  it('skips when the summary is unchanged', () => expect(shouldRefresh(line(), 'a', '2026-12-05')).toBe(false));
  it('skips a changed summary after 3 lines today', () => expect(shouldRefresh(line({ count: 3 }), 'b', '2026-12-05')).toBe(false));
  it('fetches a changed summary when the 3 were yesterday', () => expect(shouldRefresh(line({ count: 3, day: '2026-12-04' }), 'b', '2026-12-05')).toBe(true));
  it('fetches a changed summary under the cap', () => expect(shouldRefresh(line({ count: 2 }), 'b', '2026-12-05')).toBe(true));
});
