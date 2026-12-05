import { act } from 'react';
import { createRoot } from 'test-renderer';

import type { Mood } from '../orbi/protocol';
import { Orbi } from './Orbi';

jest.mock('../prefs', () => ({ useTheme: () => ({ scheme: 'light' }) }));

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
