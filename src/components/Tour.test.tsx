import { router } from 'expo-router';
import { act } from 'react';
import { AccessibilityInfo, BackHandler, Text, View, type ViewInstance } from 'react-native';
import { createRoot, type Root } from 'test-renderer';

import { STOPS } from '../rules/tour';
import { Tour, tourTarget } from './Tour';

const MockText = Text;
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }) }));
jest.mock('../prefs', () => ({
  useTheme: () => ({ scheme: 'light', type: {}, colors: {} }),
  useStyles: () => ({}),
  usePrefs: () => ({ outfit: null }),
}));
jest.mock('./ui', () => ({ Label: ({ children }: { children: string }) => <MockText>{children}</MockText>, Pill: ({ label, onPress }: { label: string; onPress: () => void }) => <MockText onPress={onPress}>{label}</MockText> }));

const SCREEN = { x: 0, y: 24, width: 360, height: 776 };
const onEnd = jest.fn();
let root: Root;
let back: () => boolean | null | undefined;

/** A view that says it's at this place in the window. */
const at = (x: number, y: number, width: number, height: number) =>
  ({ measureInWindow: (done: (...box: number[]) => void) => done(x, y, width, height) }) as unknown as ViewInstance;

async function open() {
  root = createRoot();
  await act(async () => root.render(<Tour onEnd={onEnd} />));
  const overlay = root.container.queryAll((n) => !!n.props.onStartShouldSetResponder)[0];
  await act(async () => overlay.props.onLayout({ nativeEvent: { layout: SCREEN } }));
  await act(async () => jest.advanceTimersByTime(1000));
}

const all = () => JSON.stringify(root.container.toJSON());
const press = (label: string) => {
  const button = root.container.queryAll((n) => !!(n.props.onClick ?? n.props.onPress) && JSON.stringify(n.toJSON()).includes(`"${label}"`))[0];
  return act(async () => (button.props.onClick ?? button.props.onPress)({}));
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
    back = handler as typeof back;
    return { remove: jest.fn() };
  });
  // Every View in these tests is the overlay or inside it; only the overlay gets measured.
  jest.spyOn((View as unknown as { prototype: ViewInstance }).prototype, 'measureInWindow').mockImplementation((done) => done(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height));
  tourTarget('number')(at(16, 200, 328, 240));
  tourTarget('add')(at(148, 700, 64, 64));
  tourTarget('budget')(at(212, 700, 64, 64));
  tourTarget('orbi')(at(220, 34, 44, 44));
  tourTarget('accounts')(at(276, 700, 64, 64));
});
afterEach(async () => {
  await act(async () => root.unmount()); // Orbi's animation would keep jest alive
  jest.useRealTimers();
});

test('Next walks the five stops in order, each announced', async () => {
  await open();
  for (const [i, stop] of STOPS.entries()) {
    expect(all()).toContain(stop.text);
    expect(all()).toContain(`${i + 1} of 5`);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(stop.text);
    if (i < 4) await press('Next');
  }
  expect(all()).not.toContain('"Next"');
  expect(onEnd).not.toHaveBeenCalled();
});

test('the hole is placed from the overlay, not the window', async () => {
  await open();
  expect(all()).toContain('M38 168'); // 200 in the window - the overlay's 24 - 8 of padding; 16 - 8 + the corner's 30
});

test('Skip and Back end it', async () => {
  await open();
  await press('Skip');
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(back()).toBe(true);
  expect(onEnd).toHaveBeenCalledTimes(2);
  expect(router.push).not.toHaveBeenCalled();
});

test('the last stop ends it, with or without adding an Account', async () => {
  await open();
  for (let i = 0; i < 4; i++) await press('Next');
  await press('Done');
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(router.push).not.toHaveBeenCalled();
  await press('Add an Account');
  expect(onEnd).toHaveBeenCalledTimes(2);
  expect(router.push).toHaveBeenCalledWith('/accounts/edit');
});

test('a missing or empty target is skipped and not counted', async () => {
  tourTarget('number')(null);
  tourTarget('budget')(at(0, 0, 0, 0));
  await open();
  expect(all()).toContain(STOPS[1].text);
  expect(all()).toContain('1 of 3');
  await press('Next');
  expect(all()).toContain(STOPS[3].text);
});

test('nothing to show ends it', async () => {
  for (const { key } of STOPS) tourTarget(key)(null);
  await open();
  expect(onEnd).toHaveBeenCalledTimes(1);
});
