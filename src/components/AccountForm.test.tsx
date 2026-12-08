import { act } from 'react';
import { Text, TextInput } from 'react-native';
import { createRoot } from 'test-renderer';

import AccountForm from '../app/accounts/edit';
import { addAccount } from '../db/accounts';
import { kindAbove } from './accountKinds';

const MockText = Text;
const MockInput = TextInput;
jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('../db/accounts', () => ({ addAccount: jest.fn(async () => {}) }));
jest.mock('../prefs', () => ({ useTheme: () => ({ type: {} }), useStyles: () => ({}), useAmounts: () => ({ text: (s: string) => s }) }));
jest.mock('./Screen', () => ({ Screen: ({ children }: { children: unknown }) => children }));
jest.mock('./Chip', () => ({
  Chips: ({ children }: { children: unknown }) => children,
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => <MockText onPress={onPress}>{label}</MockText>,
}));
jest.mock('./ui', () => ({
  Surface: ({ children }: { children: unknown }) => children,
  Label: () => null,
  Input: (props: object) => <MockInput {...props} />,
  Pill: ({ label, onPress }: { label: string; onPress: () => void }) => <MockText onPress={onPress}>{label}</MockText>,
}));

async function setup() {
  const root = createRoot();
  await act(async () => root.render(<AccountForm />));
  const shown = () => JSON.stringify(root.container.toJSON());
  const press = (label: string) => act(async () => root.container.queryAll((n) => !!n.props.onPress && JSON.stringify(n.props.children) === JSON.stringify(label))[0].props.onPress());
  const nameBox = () => root.container.queryAll((n) => n.props.accessibilityLabel === 'Name' && !!n.props.onChangeText)[0].props;
  const type = (text: string) => act(async () => nameBox().onChangeText(text));
  return { shown, press, type, name: () => nameBox().value };
}

beforeEach(() => jest.clearAllMocks());

test('typing a known name picks its kind and saves it spelled right', async () => {
  const { press, type } = await setup();
  await type('gcash');
  await press('Save');
  expect(addAccount).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ name: 'GCash', kind: 'gcash' }));
});

test('a new Account is never Cash by accident: the kind has to be picked', async () => {
  const { shown, press, type } = await setup();
  await type('ipon');
  await press('Save');
  expect(addAccount).not.toHaveBeenCalled();
  expect(shown()).toContain('Pick a kind.');
});

test('picking a kind names the Account after it, and follows a change of mind', async () => {
  const { press, name } = await setup();
  await press('Maya');
  expect(name()).toBe('Maya');
  await press('GCash');
  expect(name()).toBe('GCash');
  await press('Save');
  expect(addAccount).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ name: 'GCash', kind: 'gcash' }));
});

test('a bank is picked from the list or typed, and a typed name is kept', async () => {
  const { press, type, name } = await setup();
  await press('GCash');
  await press('Bank');
  expect(name()).toBe('');
  await press('BDO');
  expect(name()).toBe('BDO');
  await type('BPI Savings');
  await press('Cash');
  expect(name()).toBe('BPI Savings');
});

test('the Accounts tab leaves out a kind that only repeats the name', () => {
  expect(kindAbove({ kind: 'gcash', name: 'Gcash' })).toBeNull();
  expect(kindAbove({ kind: 'cash', name: 'Gcash' })).toBe('Cash');
  expect(kindAbove({ kind: 'bank', name: 'BPI' })).toBe('Bank');
});
