// The Kepler mark's planet on its orbit, in the logo's units (assets/logo.svg). It follows Kepler's second law: fast as it
// swings past the sun, slow on the far side. The drawn sun sits a little inside the orbit's focus, clear of the thick ring.
const A = 316; // the ellipse's half-width and half-height, and how far right it sits, before the logo's -24° tilt
const B = 261;
const RIGHT = 20;
const ECC = Math.sqrt(A * A - B * B) / A;
const TILT = (-24 * Math.PI) / 180;

/** Where the planet is after `m`, its time along the orbit in radians (2π is one lap, 0 is nearest the sun). */
export function orbitPoint(m: number): { x: number; y: number } {
  'worklet';
  let e = m + ECC * Math.sin(m); // Kepler's equation m = e - ECC·sin(e), solved by Newton's method
  for (let i = 0; i < 10; i++) e -= (e - ECC * Math.sin(e) - m) / (1 - ECC * Math.cos(e));
  const x = RIGHT - A * Math.cos(e);
  const y = -B * Math.sin(e);
  return { x: x * Math.cos(TILT) - y * Math.sin(TILT), y: x * Math.sin(TILT) + y * Math.cos(TILT) };
}

/** The time along the orbit at which the planet sits in its logo spot, 6° past the far end. */
export const HOME = (() => {
  const e = (6 * Math.PI) / 180 - Math.PI;
  return e - ECC * Math.sin(e);
})();
