import { act } from 'react';
import { AccessibilityInfo } from 'react-native';
import { createRoot, type Root } from 'test-renderer';

import type { News } from '../db/streak';
import { THEMES as mockThemes } from '../theme';
import { Celebration } from './Celebration';

jest.mock('../prefs', () => ({
  useTheme: () => mockThemes.dark,
  useStyles: (make: (t: typeof mockThemes.dark) => unknown) => make(mockThemes.dark),
  usePrefs: () => ({ outfit: null }),
}));

const CHEER: News = { days: 19, cheer: true, wear: null, outfit: null, planet: null };
const onDone = jest.fn();
let root: Root;

async function show(news: News, visible = true) {
  await act(async () => root.render(<Celebration news={news} visible={visible} onDone={onDone} />));
}
const all = () => JSON.stringify(root.container.toJSON());
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const tap = () => act(async () => root.container.queryAll((n) => !!n.props.onClick)[0].props.onClick({}));
const back = () => act(async () => root.container.queryAll((n) => !!n.props.onRequestClose)[0].props.onRequestClose());

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount()); // Orbi's animation would keep jest alive
  jest.useRealTimers();
});

test('cheers for 1.7 seconds, read out, then ends once', async () => {
  await show(CHEER);
  expect(all()).toContain('"19 days!"');
  expect(all()).toContain('"See you tomorrow."');
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('19 days! See you tomorrow.');
  await wait(1699);
  expect(onDone).not.toHaveBeenCalled();
  await wait(1);
  await wait(5000);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a tap ends it sooner, and only once', async () => {
  await show(CHEER);
  await tap();
  expect(onDone).toHaveBeenCalledTimes(1);
  await tap();
  await wait(5000);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("Android's Back ends it", async () => {
  await show(CHEER);
  await back();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('the first day', async () => {
  await show({ ...CHEER, days: 1 });
  expect(all()).toContain('"1 day!"');
});

test('a new outfit takes the second line', async () => {
  await show({ ...CHEER, days: 7, wear: 'salakot', outfit: 'salakot' });
  expect(all()).toContain('"7 days!"');
  expect(all()).toContain('"Orbi got a salakot!"');
  expect(all()).not.toContain('See you tomorrow.');
});

test('an outfit on a day already cheered shows alone', async () => {
  await show({ ...CHEER, cheer: false, wear: 'shades', outfit: 'shades' });
  expect(all()).toContain('"Orbi got sunglasses!"');
  expect(all()).not.toContain('19 days');
});

test('hidden, it waits; shown, it gets its full time', async () => {
  await show(CHEER, false);
  await wait(5000);
  expect(all()).not.toContain('19 days!');
  expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
  await show(CHEER);
  await wait(1000);
  await show(CHEER, false); // covered partway: starts over
  await wait(5000);
  await show(CHEER);
  await wait(1699);
  expect(onDone).not.toHaveBeenCalled();
  await wait(1);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('nothing to show ends at once', async () => {
  await show({ ...CHEER, cheer: false, wear: 'party' });
  expect(all()).not.toContain('Orbi');
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a planet: the cheer, then its card, which stays until the button', async () => {
  await show({ ...CHEER, days: 21, planet: 2 });
  expect(all()).toContain('"21 days!"');
  expect(all()).not.toContain('Kepler-16b');
  await wait(1700);
  expect(all()).not.toContain('21 days!');
  for (const s of ['"You discovered a planet"', '"Kepler-16b"', '"It orbits two suns, like Tatooine in Star Wars."']) expect(all()).toContain(s);
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('You discovered a planet: Kepler-16b. It orbits two suns, like Tatooine in Star Wars.');
  await wait(60_000);
  expect(onDone).not.toHaveBeenCalled();
  expect(root.container.queryAll((n) => n.props.accessibilityLabel === 'Add to my planets')).not.toHaveLength(0);
  await tap();
  await tap();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a planet on a day already cheered goes straight to its card, and Back ends it', async () => {
  await show({ ...CHEER, cheer: false, planet: 0 });
  expect(all()).toContain('"Kepler-22b"');
  expect(all()).not.toContain('19 days');
  await back();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a tap or Back during the cheer goes on to the card', async () => {
  await show({ ...CHEER, planet: 0 });
  await tap();
  expect(all()).toContain('"Kepler-22b"');
  await show({ ...CHEER, planet: 1 });
  expect(all()).toContain('"19 days!"');
  await back();
  expect(all()).toContain('"Kepler-186f"');
  expect(onDone).not.toHaveBeenCalled();
});

test('hidden, the card waits; shown again, it is still the card', async () => {
  const news = { ...CHEER, planet: 2 };
  await show(news);
  await wait(1700);
  await show(news, false);
  expect(all()).not.toContain('Kepler-16b');
  await wait(5000);
  await show(news);
  expect(all()).toContain('"Kepler-16b"');
  expect(all()).not.toContain('19 days!');
  expect(onDone).not.toHaveBeenCalled();
});
