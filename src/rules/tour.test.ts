import { bubbleSide, hole } from './tour';

const screen = { width: 360, height: 800 };

test('the hole is the target with room around it', () => {
  expect(hole({ x: 100, y: 200, width: 50, height: 40 }, screen)).toEqual({ x: 92, y: 192, width: 66, height: 56 });
});

test('a target at an edge keeps its hole on the screen', () => {
  expect(hole({ x: 4, y: 0, width: 50, height: 40 }, screen)).toEqual({ x: 0, y: 0, width: 62, height: 48 });
  expect(hole({ x: 320, y: 780, width: 60, height: 60 }, screen)).toEqual({ x: 312, y: 772, width: 48, height: 28 });
});

test('the bubble goes on the side with more room', () => {
  expect(bubbleSide({ x: 16, y: 190, width: 328, height: 240 }, 800)).toBe('below'); // the big number
  expect(bubbleSide({ x: 148, y: 700, width: 64, height: 64 }, 800)).toBe('above'); // the tab bar
  expect(bubbleSide({ x: 220, y: 30, width: 44, height: 44 }, 800)).toBe('below'); // Orbi's icon
});
