import { router } from 'expo-router';
import { act } from 'react';
import { Text } from 'react-native';
import { createRoot, type Root } from 'test-renderer';

import { OrbiAsk } from './OrbiAsk';

const MockText = Text;
const mockSetOrbi = jest.fn();
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('../prefs', () => ({
  useTheme: () => ({ scheme: 'light', type: {} }),
  useStyles: () => ({}),
  usePrefs: () => ({ setOrbi: mockSetOrbi, outfit: null }),
}));
jest.mock('./Screen', () => ({ Screen: ({ children }: { children: unknown }) => children }));
jest.mock('./ui', () => ({ Surface: ({ children }: { children: unknown }) => children, Pill: ({ label, onPress }: { label: string; onPress: () => void }) => <MockText onPress={onPress}>{label}</MockText> }));

async function setup() {
  const root = createRoot();
  await act(async () => root.render(<OrbiAsk />));
  const press = (label: string) => root.container.queryAll((n) => !!n.props.onPress && JSON.stringify(n.toJSON()).includes(label))[0].props.onPress();
  mounted = root;
  return { root, press };
}

let mounted: Root;
beforeEach(() => jest.clearAllMocks());
afterEach(() => act(async () => mounted.unmount())); // Orbi's animation would keep jest alive

test('says what is sent, and that it leaves the phone', async () => {
  const { root } = await setup();
  const all = JSON.stringify(root.container.toJSON());
  for (const s of ['an outside AI service', 'your name, balances, budget and spending totals', 'any entries I look up', 'what you type, say or photograph for me', 'Orbi is for people 18 and over.', 'once a day']) {
    expect(all).toContain(s);
  }
});

test('each button does only its own thing', async () => {
  const { press } = await setup();
  press('turn on Orbi');
  expect(mockSetOrbi).toHaveBeenCalledWith(true);
  expect(router.back).not.toHaveBeenCalled();
  mockSetOrbi.mockClear();
  press('Not now');
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(mockSetOrbi).not.toHaveBeenCalled();
});
