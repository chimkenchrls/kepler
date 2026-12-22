import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';

import DailySettings from '../app/settings/daily';
import { setSetting } from '../db/settings';

const MockText = Text;
const mockSaved = new Map<string, string>();
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('expo-sqlite', () => { const db = {}; return { useSQLiteContext: () => db }; });
jest.mock('../db/categories', () => ({ listCategories: async () => [{ id: 's', name: 'Salary', archived: 0 }] }));
jest.mock('../db/daily', () => ({ lastCycleIncome: async () => null }));
jest.mock('../db/settings', () => ({
  getSetting: async (_db: unknown, key: string) => mockSaved.get(key) ?? null,
  setSetting: jest.fn(async (_db: unknown, key: string, value: string) => { mockSaved.set(key, value); }),
}));
jest.mock('../prefs', () => ({ useTheme: () => ({ type: {} }), useStyles: () => ({}) }));
jest.mock('./Screen', () => ({ Screen: ({ children }: { children: unknown }) => children }));
jest.mock('./Chip', () => ({
  Chips: ({ children }: { children: unknown }) => children,
  Chip: ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => <MockText onPress={onPress} accessibilityState={{ selected }}>{label}</MockText>,
}));
jest.mock('./ui', () => ({
  Surface: ({ children }: { children: unknown }) => children,
  Label: ({ children }: { children: string }) => <MockText>{children}</MockText>,
}));

async function setup(saved: Record<string, string>) {
  mockSaved.clear();
  for (const [key, value] of Object.entries(saved)) mockSaved.set(key, value);
  const root = createRoot();
  await act(async () => root.render(<DailySettings />));
  const chips = () => root.container.queryAll((n) => !!n.props.onPress && typeof n.props.children === 'string');
  const press = (label: string) => act(async () => chips().find((n) => n.props.children === label)!.props.onPress());
  return {
    press,
    shown: () => JSON.stringify(root.container.toJSON()),
    labels: () => chips().map((n) => n.props.children),
    selected: () => chips().filter((n) => n.props.accessibilityState?.selected).map((n) => n.props.children),
  };
}

beforeEach(() => jest.clearAllMocks());

test('twice a month: starts on Same as last time, and a pair can be picked and undone', async () => {
  const { press, selected } = await setup({ cycle_every: 'twice' });
  expect(selected()).toContain('Same as last time');
  expect(setSetting).not.toHaveBeenCalled(); // opening the screen changes nothing
  await press('15 & 30');
  expect(mockSaved.get('paydays')).toBe('15,30');
  expect(selected()).toContain('15 & 30');
  expect(selected()).not.toContain('Same as last time');
  await press('Same as last time');
  expect(mockSaved.get('paydays')).toBe('');
  expect(selected()).toContain('Same as last time');
});

test('monthly: the days open on a tap, and close once one is picked', async () => {
  const { press, labels, selected } = await setup({ cycle_every: 'monthly' });
  expect(labels()).not.toContain('31');
  await press('Pick a day');
  expect(labels()).toContain('31');
  await press('25');
  expect(mockSaved.get('paydays')).toBe('25');
  expect(labels()).not.toContain('31');
  expect(selected()).toContain('Every 25th');
});

test('weekly has no Paydays, and paydays picked for another frequency are not used', async () => {
  const { press, shown, selected } = await setup({ cycle_every: 'weekly', paydays: '15,30' });
  expect(shown()).not.toContain('Paydays');
  await press('Monthly');
  expect(selected()).toContain('Same as last time');
  await press('Twice a month');
  expect(selected()).toContain('15 & 30');
});
