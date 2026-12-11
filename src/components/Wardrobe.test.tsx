import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';

import { THEMES as mockThemes } from '../theme';
import { Wardrobe } from './Wardrobe';

const mockSetOutfit = jest.fn();
jest.mock('./Orbi', () => ({ Orbi: () => null }));
jest.mock('../prefs', () => ({
  useTheme: () => mockThemes.dark,
  useStyles: (make: (t: typeof mockThemes.dark) => unknown) => make(mockThemes.dark),
  usePrefs: () => ({ outfit: 'shades', setOutfit: mockSetOutfit }),
}));

let root: Root;
beforeEach(async () => {
  jest.clearAllMocks();
  root = createRoot();
  await act(async () => root.render(<Wardrobe best={18} />));
});
afterEach(() => act(async () => root.unmount()));

const tile = (name: string) => root.container.queryAll((n) => String(n.props.accessibilityLabel).startsWith(name))[0];
const press = (name: string) => act(async () => tile(name).props.onClick({}));

test('what is worn, owned and still locked', () => {
  expect(tile('Sunglasses').props.accessibilityLabel).toBe('Sunglasses, wearing');
  expect(tile('Party hat').props.accessibilityLabel).toBe('Party hat, yours');
  expect(tile('Astronaut helmet').props.accessibilityLabel).toBe('Astronaut helmet, locked, 30 days to win it');
  expect(tile('Crown').props.accessibilityLabel).toBe('Crown, locked, 100 days to win it');
  expect(tile('Sunglasses').props.accessibilityState).toMatchObject({ selected: true, disabled: false });
  expect(tile('Salakot').props.accessibilityState).toMatchObject({ selected: false, disabled: false });
  expect(tile('Crown').props.accessibilityState).toMatchObject({ disabled: true });
  const shown = JSON.stringify(root.container.toJSON());
  for (const s of ['"WEARING"', '"30 DAYS"', '"100 DAYS"']) expect(shown).toContain(s);
  expect(shown.match(/"YOURS"/g)).toHaveLength(2);
});

test('tapping puts an outfit on, or takes the worn one off', async () => {
  await press('Salakot');
  expect(mockSetOutfit).toHaveBeenCalledWith('salakot');
  await press('Sunglasses');
  expect(mockSetOutfit).toHaveBeenCalledWith(null);
});
