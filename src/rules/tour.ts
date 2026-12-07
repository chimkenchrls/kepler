// Orbi's tour (docs/superpowers/specs/2026-12-07-tour-design.md).
export type Stop = 'number' | 'add' | 'budget' | 'orbi' | 'accounts';

export const STOPS: { key: Stop; text: string }[] = [
  { key: 'number', text: "This is what's safe to spend today. Stay under it and your money lasts until payday." },
  { key: 'add', text: 'Spent something? Tap + to log it. Money coming in goes here too.' },
  { key: 'budget', text: 'Set a budget for the month here, and see where your money went.' },
  { key: 'orbi', text: 'This is me! Turn me on and I can log things for you. Just tell me what you spent.' },
  { key: 'accounts', text: 'Last one! Add your GCash, Maya or bank here to see all your money in one place.' },
];

export type Box = { x: number; y: number; width: number; height: number };

const PADDING = 8;

/** The lit area: the target plus some room around it, kept inside the screen. */
export function hole(target: Box, screen: { width: number; height: number }): Box {
  const x = Math.max(0, target.x - PADDING);
  const y = Math.max(0, target.y - PADDING);
  const right = Math.min(screen.width, target.x + target.width + PADDING);
  const bottom = Math.min(screen.height, target.y + target.height + PADDING);
  return { x, y, width: right - x, height: bottom - y };
}

/** Where the bubble goes: the side of the lit area with more room. */
export function bubbleSide(lit: Box, screenHeight: number): 'above' | 'below' {
  return lit.y > screenHeight - (lit.y + lit.height) ? 'above' : 'below';
}
