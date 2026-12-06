import { act } from 'react';
import { Text } from 'react-native';
import { createRoot, type Root } from 'test-renderer';

import { useLoaded } from './Spinner';

jest.mock('../prefs', () => ({ useTheme: () => ({ colors: {} }) }));

function Probe({ ready }: { ready: boolean }) {
  return <Text>{useLoaded(ready) ? 'content' : 'spinner'}</Text>;
}
const shows = (root: Root) => (JSON.stringify(root.container.toJSON()).includes('content') ? 'content' : 'spinner');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('a quick load still shows the spinner for a second, and a month change starts the second again', async () => {
  const root = createRoot();
  await act(async () => root.render(<Probe ready={false} />));
  await act(async () => root.render(<Probe ready />)); // data in at once
  expect(shows(root)).toBe('spinner');
  await act(async () => jest.advanceTimersByTime(999));
  expect(shows(root)).toBe('spinner');
  await act(async () => jest.advanceTimersByTime(1));
  expect(shows(root)).toBe('content');

  await act(async () => root.render(<Probe ready={false} />)); // e.g. another month picked
  expect(shows(root)).toBe('spinner');
  await act(async () => root.render(<Probe ready />));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(shows(root)).toBe('content');
});

test('data already in shows at once, and a slow load shows as soon as it lands', async () => {
  const root = createRoot();
  await act(async () => root.render(<Probe ready />));
  expect(shows(root)).toBe('content');

  const slow = createRoot();
  await act(async () => slow.render(<Probe ready={false} />));
  await act(async () => jest.advanceTimersByTime(3000));
  await act(async () => slow.render(<Probe ready />));
  expect(shows(slow)).toBe('content');
});
