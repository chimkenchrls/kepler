import { HOME, orbitPoint } from './orbit';

const step = (m: number) => {
  const a = orbitPoint(m);
  const b = orbitPoint(m + 0.01);
  return Math.hypot(b.x - a.x, b.y - a.y);
};

test('HOME puts the planet in its logo spot', () => {
  const p = orbitPoint(HOME);
  expect(p.x).toBeCloseTo(316.5, 0);
  expect(p.y).toBeCloseTo(-111, 0);
});
test('the planet stays on the ring', () => {
  for (let m = -7; m < 7; m += 0.1) {
    const { x, y } = orbitPoint(m);
    const c = Math.cos((24 * Math.PI) / 180);
    const s = Math.sin((24 * Math.PI) / 180);
    const [u, v] = [x * c - y * s, x * s + y * c]; // undo the tilt
    expect(((u - 20) / 316) ** 2 + (v / 261) ** 2).toBeCloseTo(1, 6);
  }
});
test('it moves fastest past the sun', () => {
  expect(step(0) / step(Math.PI)).toBeGreaterThan(3);
  const fromSun = (m: number) => Math.hypot(orbitPoint(m).x + 107.8, orbitPoint(m).y - 48); // the sun is at (-107.8, 48)
  for (let m = 0.1; m < 6.2; m += 0.1) expect(fromSun(m)).toBeGreaterThan(fromSun(0));
});
