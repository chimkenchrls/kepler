import type { SQLiteDatabase } from 'expo-sqlite';

import { makePost } from '../orbi/client';
import { orbiPost } from './orbi';
import { getSetting, setSetting } from './settings';

jest.mock('./settings');
jest.mock('../orbi/client');
jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-id' }));

const db = {} as SQLiteDatabase;
const settings = new Map<string, string>();
const send = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  settings.clear();
  (getSetting as jest.Mock).mockImplementation(async (_db, key) => settings.get(key) ?? null);
  (setSetting as jest.Mock).mockImplementation(async (_db, key, value) => { settings.set(key, value); });
  send.mockResolvedValue({ ok: true, data: {} });
  (makePost as jest.Mock).mockReturnValue(send);
});

describe('orbiPost', () => {
  it.each([undefined, 'off', 'junk'])('sends nothing and makes no install id when the setting is %p', async (v) => {
    if (v) settings.set('orbi', v);
    expect(await orbiPost(db)('/chat', {})).toEqual({ ok: false, text: 'Orbi is off.' });
    expect(makePost).not.toHaveBeenCalled();
    expect(setSetting).not.toHaveBeenCalled();
  });
  it('sends when on, and saves the messages left with this month', async () => {
    settings.set('orbi', 'on');
    settings.set('install_id', 'abc');
    const onMessages = jest.fn();
    await orbiPost(db, onMessages)('/chat', { a: 1 });
    expect(makePost).toHaveBeenCalledWith('abc', expect.any(Function));
    expect(send).toHaveBeenCalledWith('/chat', { a: 1 });
    (makePost as jest.Mock).mock.calls[0][1]({ left: 7, of: 30 });
    expect(JSON.parse(settings.get('orbi_messages')!)).toEqual({ left: 7, of: 30, month: expect.stringMatching(/^\d{4}-\d{2}$/) });
    expect(onMessages).toHaveBeenCalledWith({ left: 7, of: 30 });
  });
  it('ignores a failed save', async () => {
    settings.set('orbi', 'on');
    settings.set('install_id', 'abc');
    await orbiPost(db)('/chat', {});
    // A rejected promise nobody handles escapes unseen in jest, so check the rejection gets handled.
    const failed = Promise.reject(new Error('disk'));
    const catchSpy = jest.spyOn(failed, 'catch');
    (setSetting as jest.Mock).mockReturnValueOnce(failed);
    (makePost as jest.Mock).mock.calls[0][1]({ left: 1, of: 30 });
    expect(catchSpy).toHaveBeenCalled();
    await failed.catch(() => {});
  });
});
