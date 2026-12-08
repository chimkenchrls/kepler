import { act } from 'react';
import { AppState } from 'react-native';
import { createRoot } from 'test-renderer';

import { useReload } from './useReload';

// On screen the whole time, so focus behaves like a plain effect.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
jest.mock('expo-router', () => ({ useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]) }));

const cleanup = jest.fn();
const effect = jest.fn(() => cleanup);

function Probe() {
  useReload(effect);
  return null;
}

test('runs on focus and each time Kepler is reopened, cleaning up the run before', async () => {
  let change: (state: string) => void = () => {};
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: typeof change) => {
    change = listener;
    return { remove };
  }) as never);
  const root = createRoot();
  await act(async () => root.render(<Probe />));
  expect(effect).toHaveBeenCalledTimes(1);

  change('background');
  expect(effect).toHaveBeenCalledTimes(1);
  change('active');
  expect(effect).toHaveBeenCalledTimes(2);
  expect(cleanup).toHaveBeenCalledTimes(1);

  await act(async () => root.unmount());
  expect(cleanup).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
});
