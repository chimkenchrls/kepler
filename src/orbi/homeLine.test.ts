import { type CachedLine, lineText, parseCachedLine, shouldRefresh } from './homeLine';

const line = (over: Partial<CachedLine> = {}): CachedLine => ({ text: 'hi', mood: 'happy', key: 'a', day: '2026-12-05', count: 1, ...over });

describe('shouldRefresh', () => {
  it('fetches when nothing is cached', () => expect(shouldRefresh(null, 'a', '2026-12-05')).toBe(true));
  it('skips when the summary is unchanged', () => expect(shouldRefresh(line(), 'a', '2026-12-05')).toBe(false));
  it('skips a changed summary after 3 lines today', () => expect(shouldRefresh(line({ count: 3 }), 'b', '2026-12-05')).toBe(false));
  it('fetches a changed summary when the 3 were yesterday', () => expect(shouldRefresh(line({ count: 3, day: '2026-12-04' }), 'b', '2026-12-05')).toBe(true));
  it('fetches a changed summary under the cap', () => expect(shouldRefresh(line({ count: 2 }), 'b', '2026-12-05')).toBe(true));
});

describe('parseCachedLine', () => {
  it('round-trips a good line', () => expect(parseCachedLine(JSON.stringify(line()))).toEqual(line()));
  it.each([null, '', 'nope', '5', 'null', '{}', JSON.stringify({ ...line(), mood: 'sad' }), JSON.stringify({ ...line(), count: '1' }), JSON.stringify({ ...line(), text: 3 })])(
    'rejects garbage %s', (raw) => expect(parseCachedLine(raw)).toBeNull());
});

describe('lineText', () => {
  it('shows the line when it matches the current summary', () => expect(lineText(line(), 'a', false)).toBe('hi'));
  it('says Tap to talk for a stale line', () => expect(lineText(line(), 'b', false)).toBe('Tap to talk'));
  it('says Tap to talk until the summary is known', () => expect(lineText(line(), null, false)).toBe('Tap to talk'));
  it('says Tap to talk when balances are hidden', () => expect(lineText(line(), 'a', true)).toBe('Tap to talk'));
});
