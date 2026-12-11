import { act } from 'react';
import { createRoot } from 'test-renderer';

import type { Mood } from '../orbi/protocol';
import { OUTFITS } from '../rules/streak';
import { Orbi } from './Orbi';

jest.mock('../prefs', () => ({ useTheme: () => ({ scheme: 'light' }), usePrefs: () => ({ outfit: 'crown' }) }));

const MOODS: Mood[] = ['happy', 'cheeky', 'thinking', 'celebrating', 'worried', 'surprised'];

test.each(MOODS)('renders %s, moving and still, and at icon size', async (mood) => {
  for (const props of [{ size: 120 }, { size: 120, still: true }, { size: 24 }]) {
    const root = createRoot();
    await act(async () => {
      root.render(<Orbi mood={mood} {...props} />);
    });
    expect(JSON.stringify(root.container.toJSON())).toContain('Orbi');
    await act(async () => {
      root.unmount();
    });
  }
});

async function json(element: React.ReactElement) {
  const root = createRoot();
  await act(async () => {
    root.render(element);
  });
  const out = JSON.stringify(root.container.toJSON()).replace(/"[bc]r\d+\w*"/g, '"id"'); // each render's gradient and clip ids differ
  await act(async () => {
    root.unmount();
  });
  return out;
}

test.each(MOODS)('%s wears every outfit', async (mood) => {
  for (const { key } of OUTFITS) expect(await json(<Orbi mood={mood} size={120} outfit={key} />)).toContain('Orbi');
});

test('an icon-size Orbi wears nothing, and a big one wears the saved outfit unless told otherwise', async () => {
  const bare = await json(<Orbi size={120} outfit={null} />);
  expect(await json(<Orbi size={24} />)).toBe(await json(<Orbi size={24} outfit={null} />));
  expect(await json(<Orbi size={120} />)).not.toBe(bare);
  expect(await json(<Orbi size={120} outfit="party" />)).not.toBe(bare);
});
