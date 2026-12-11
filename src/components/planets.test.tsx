import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'test-renderer';

import { PLANETS } from '../rules/streak';
import { THEMES as mockThemes } from '../theme';
import { Planet, PlanetList } from './Planet';
import { SolarSystem } from './SolarSystem';

jest.mock('../prefs', () => ({
  useTheme: () => mockThemes.dark,
  useStyles: (make: (t: typeof mockThemes.dark) => unknown) => make(mockThemes.dark),
}));

let root: Root;
beforeEach(() => {
  root = createRoot();
});
afterEach(() => act(async () => root.unmount())); // the orbits' clock would keep jest alive

async function show(element: ReactElement) {
  await act(async () => root.render(element));
  return JSON.stringify(root.container.toJSON());
}
const svgs = (json: string) => json.match(/"RNSVGSvgView[^"]*"/g)?.length ?? 0;

test('the solar system draws each planet found, and says how many', async () => {
  const none = await show(<SolarSystem planets={0} />);
  expect(none).toContain('"No planets yet"');
  expect(svgs(none)).toBe(1); // the sun and the orbits
  const one = await show(<SolarSystem planets={1} />);
  expect(one).toContain('"1 planet found"');
  expect(svgs(one)).toBe(2);
  const twelve = await show(<SolarSystem planets={12} />);
  expect(twelve).toContain('"12 planets found"');
  expect(svgs(twelve)).toBe(13);
});

test('every planet has its own drawing', async () => {
  const drawings = new Set<string>();
  for (let i = 0; i < PLANETS.length; i++) drawings.add((await show(<Planet index={i} size={42} />)).replace(/planet\d+/g, ''));
  expect(drawings.size).toBe(12);
});

test('the list: each planet found with its fact, then the next one', async () => {
  const two = await show(<PlanetList planets={2} days={18} />);
  for (const s of ['Kepler-22b', PLANETS[0].fact, 'Kepler-186f', 'Next planet', 'In 3 days']) expect(two).toContain(`"${s}"`);
  expect(two).not.toContain('Kepler-16b');
  expect(await show(<PlanetList planets={2} days={20} />)).toContain('"In 1 day"');
  expect(await show(<PlanetList planets={0} days={0} />)).toContain('"In 7 days"');
});

test('after the twelfth planet there is no next one', async () => {
  const all = await show(<PlanetList planets={12} days={84} />);
  expect(all).toContain('"Kepler-1649c"');
  expect(all).not.toContain('Next planet');
});
