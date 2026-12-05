import { HOME, orbitPoint } from './orbit';

const step = (m: number) => {
  const a = orbitPoint(m);
  const b = orbitPoint(m + 0.01);
  return Math.hypot(b.x - a.x, b.y - a.y);
};

test('HOME puts the planet in its logo spot', () => {
  const p = orbitPoint(HOME);
  expect(p.x).toBeCloseTo(276, 0);
  expect(p.y).toBeCloseTo(35, 0);
});
test('the planet stays on the ring', () => {
  for (let m = -7; m < 7; m += 0.1) {
    const { x, y } = orbitPoint(m);
    const c = Math.cos((24 * Math.PI) / 180);
    const s = Math.sin((24 * Math.PI) / 180);
    const [u, v] = [x * c - y * s, x * s + y * c]; // undo the tilt
    expect((u / 320) ** 2 + (v / 215) ** 2).toBeCloseTo(1, 6);
  }
});
test('it moves fastest past the sun', () => {
  expect(step(0) / step(Math.PI)).toBeGreaterThan(5);
  const sun = orbitPoint(0);
  expect(Math.hypot(sun.x + 217, sun.y - 96)).toBeLessThan(90); // nearest point is beside the sun at (-217, 96)
});
