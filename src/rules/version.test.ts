import { isNewer, parseLatest, tagVersion } from './version';

describe('isNewer', () => {
  test.each([
    ['1.10.0', '1.9.0', true],
    ['v1.2.0', '1.1.9', true],
    ['1.0.1', '1.0', true],
    ['1.0', '1.0.0', false],
    ['1.0.0', '1.0', false],
    ['1.0.0', '1.0.1', false],
    ['1.2.0-beta', '1.0.0', false],
    ['latest', '1.0.0', false],
    ['', '1.0.0', false],
    ['2.0.0', 'junk', false],
  ])('%s vs %s is %p', (a, b, want) => expect(isNewer(a, b)).toBe(want));
});

describe('tagVersion', () => {
  test.each([['v1.2.0', '1.2.0'], ['1.2.0', '1.2.0'], ['nightly', null], [42, null], [undefined, null]])('%p gives %p', (tag, want) => {
    expect(tagVersion(tag)).toBe(want);
  });
});

describe('parseLatest', () => {
  test('reads a saved check', () => expect(parseLatest('{"day":"2026-12-07","version":"1.2.0"}')).toEqual({ day: '2026-12-07', version: '1.2.0' }));
  test('keeps a null version', () => expect(parseLatest('{"day":"2026-12-07","version":null}')).toEqual({ day: '2026-12-07', version: null }));
  test.each([null, '', 'junk', '[]', 'null', '{"day":5,"version":"1.0.0"}', '{"day":"2026-12-07","version":7}', '{"day":"2026-12-07"}'])('%p is nothing', (raw) => {
    expect(parseLatest(raw)).toBeNull();
  });
});
