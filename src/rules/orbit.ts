// The Kepler mark's planet on its orbit, in the logo's units (assets/logo.svg). The sun sits at the ellipse's focus,
// so the planet follows Kepler's second law: fast as it swings past the sun, slow on the far side.
const A = 320; // the ellipse's half-width and half-height, before the logo's -24° tilt
const B = 215;
const ECC = Math.sqrt(A * A - B * B) / A;
const TILT = (-24 * Math.PI) / 180;

/** Where the planet is after `m`, its time along the orbit in radians (2π is one lap, 0 is nearest the sun). */
export function orbitPoint(m: number): { x: number; y: number } {
  'worklet';
  let e = m + ECC * Math.sin(m); // Kepler's equation m = e - ECC·sin(e), solved by Newton's method
  for (let i = 0; i < 10; i++) e -= (e - ECC * Math.sin(e) - m) / (1 - ECC * Math.cos(e));
  const x = -A * Math.cos(e);
  const y = -B * Math.sin(e);
  return { x: x * Math.cos(TILT) - y * Math.sin(TILT), y: x * Math.sin(TILT) + y * Math.cos(TILT) };
}

/** The time along the orbit at which the planet sits in its logo spot, (276, 35). */
export const HOME = (() => {
  const x = 276 * Math.cos(-TILT) - 35 * Math.sin(-TILT);
  const y = 276 * Math.sin(-TILT) + 35 * Math.cos(-TILT);
  const e = Math.atan2(y / B, x / A) - Math.PI;
  return e - ECC * Math.sin(e);
})();
