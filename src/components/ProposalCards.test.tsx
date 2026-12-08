import { router } from 'expo-router';
import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';

import { addEntry, getEntry } from '../db/entries';
import { today } from '../rules/dates';
import { ProposalCards } from './ProposalCards';

const MockText = Text;
const mockDb = {};
let mockFocus: () => void = () => {};
jest.mock('expo-crypto', () => ({ randomUUID: () => 'card-id' }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: (effect: () => void) => { mockFocus = effect; } }));
jest.mock('../db/accounts', () => ({ listAccounts: async () => [{ id: 'cash', name: 'Cash', archived: 0 }] }));
jest.mock('../db/categories', () => ({ listCategories: async () => [{ id: 'food', name: 'Food', archived: 0 }] }));
jest.mock('../db/entries', () => ({ addEntry: jest.fn(async () => {}), getEntry: jest.fn() }));
jest.mock('../prefs', () => ({ useTheme: () => ({ type: {} }), useStyles: () => ({}), useAmounts: () => ({ amount: String }) }));
jest.mock('./CategoryIcon', () => ({ CategoryIcon: () => null }));
jest.mock('./ui', () => ({
  Surface: ({ children }: { children: unknown }) => children,
  Pill: ({ label, onPress }: { label: string; onPress: () => void }) => <MockText onPress={onPress}>{label}</MockText>,
}));

async function setup() {
  const entries = [{ kind: 'expense' as const, amount: 40, date: today(), account: 'Cash', category: 'Food' }];
  const root = createRoot();
  await act(async () => root.render(<ProposalCards entries={entries} onSaved={() => {}} />));
  const shown = () => JSON.stringify(root.container.toJSON());
  const press = (label: string) => act(async () => root.container.queryAll((n) => !!n.props.onPress && JSON.stringify(n.toJSON()).includes(label))[0].props.onPress());
  const comeBack = () => act(async () => mockFocus());
  return { shown, press, comeBack };
}

beforeEach(() => jest.clearAllMocks());

test('backing out of Edit keeps the row, and it can still be saved', async () => {
  (getEntry as jest.Mock).mockResolvedValue(null);
  const { shown, press, comeBack } = await setup();
  await press('Edit');
  expect(router.push).toHaveBeenCalledWith({ pathname: '/entry', params: expect.objectContaining({ newId: 'card-id' }) });
  expect(shown()).not.toContain('Save all');
  await comeBack();
  expect(shown()).toContain('Save all');
  await press('Save all');
  expect(addEntry).toHaveBeenCalledTimes(1);
  expect(addEntry).toHaveBeenCalledWith(mockDb, expect.objectContaining({ amount: 4000 }), 'card-id');
});

test('a row saved from the form is done, so it is never saved twice', async () => {
  (getEntry as jest.Mock).mockResolvedValue({ id: 'card-id' });
  const { shown, press, comeBack } = await setup();
  await press('Edit');
  await comeBack();
  expect(shown()).toContain('Saved from the form');
  expect(shown()).not.toContain('Save all');
  expect(addEntry).not.toHaveBeenCalled();
});
