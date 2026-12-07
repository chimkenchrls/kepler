import type { SQLiteDatabase } from 'expo-sqlite';

import { checkForUpdate, pendingUpdate } from './update';
import { getSetting, setSetting } from './settings';

jest.mock('./settings');
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));

const db = {} as SQLiteDatabase;
const settings = new Map<string, string>();
const now = new Date(2026, 11, 7, 12);
const saved = () => JSON.parse(settings.get('latest_version') ?? 'null');
const release = (tag_name: unknown) => ({ ok: true, json: async () => ({ tag_name }) });
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  settings.clear();
  process.env.EXPO_PUBLIC_UPDATE_CHECK = '1';
  (getSetting as jest.Mock).mockImplementation(async (_db, key) => settings.get(key) ?? null);
  (setSetting as jest.Mock).mockImplementation(async (_db, key, value) => { settings.set(key, value); });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockResolvedValue(release('v1.2.0'));
});

describe('checkForUpdate', () => {
  test('asks GitHub and saves today with the version', async () => {
    await checkForUpdate(db, now);
    expect(fetchMock).toHaveBeenCalledWith('https://api.github.com/repos/chimkenchrls/kepler/releases/latest', expect.objectContaining({ headers: { Accept: 'application/vnd.github+json' } }));
    expect(saved()).toEqual({ day: '2026-12-07', version: '1.2.0' });
  });

  test('does nothing when the setting is off', async () => {
    delete process.env.EXPO_PUBLIC_UPDATE_CHECK;
    await checkForUpdate(db, now);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(setSetting).not.toHaveBeenCalled();
  });

  test('asks once a day', async () => {
    await checkForUpdate(db, now);
    await checkForUpdate(db, now);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await checkForUpdate(db, new Date(2026, 11, 8, 9));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('two at once make one request', async () => {
    await Promise.all([checkForUpdate(db, now), checkForUpdate(db, now)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['offline', () => fetchMock.mockRejectedValue(new Error('offline'))],
    ['404', () => fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) })],
    ['junk', () => fetchMock.mockResolvedValue(release('nightly'))],
    ['bad json', () => fetchMock.mockResolvedValue({ ok: true, json: async () => { throw new Error('x'); } })],
  ])('a failed check (%s) keeps the last version and stores today', async (_n, fail) => {
    settings.set('latest_version', '{"day":"2026-12-01","version":"1.1.0"}');
    fail();
    await checkForUpdate(db, now);
    expect(saved()).toEqual({ day: '2026-12-07', version: '1.1.0' });
  });

  test('never throws, even when saving fails', async () => {
    (setSetting as jest.Mock).mockRejectedValue(new Error('disk'));
    await expect(checkForUpdate(db, now)).resolves.toBeUndefined();
  });

  test('a junk saved setting is ignored', async () => {
    settings.set('latest_version', 'junk');
    await checkForUpdate(db, now);
    expect(saved()).toEqual({ day: '2026-12-07', version: '1.2.0' });
  });
});

describe('pendingUpdate', () => {
  test('gives the saved version when newer than this app', async () => {
    settings.set('latest_version', '{"day":"2026-12-07","version":"1.2.0"}');
    expect(await pendingUpdate(db)).toBe('1.2.0');
  });
  test.each(['{"day":"2026-12-07","version":"1.0.0"}', '{"day":"2026-12-07","version":null}', 'junk'])('%s gives null', async (v) => {
    settings.set('latest_version', v);
    expect(await pendingUpdate(db)).toBeNull();
  });
  test('gives null when the setting is off', async () => {
    delete process.env.EXPO_PUBLIC_UPDATE_CHECK;
    settings.set('latest_version', '{"day":"2026-12-07","version":"1.2.0"}');
    expect(await pendingUpdate(db)).toBeNull();
  });
});
