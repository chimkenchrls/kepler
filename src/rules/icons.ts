/**
 * Category icon keys: Kepler's own short names, saved in categories.icon. They are never an icon
 * library's names, so the library can be swapped without touching saved data.
 */
export const ICON_KEYS = [
  'food', 'coffee', 'basket', 'bus', 'car', 'plane', 'wifi', 'phone', 'receipt', 'electricity',
  'water', 'home', 'send', 'family', 'bag', 'clothes', 'health', 'medicine', 'fitness', 'games',
  'movies', 'music', 'tv', 'books', 'school', 'gift', 'wallet', 'salary', 'repairs', 'fees', 'other',
] as const;

export type IconKey = (typeof ICON_KEYS)[number];

/** The saved value as a known key, or null for the dot (no icon, or a key this version doesn't know). */
export function iconKey(value: string | null): IconKey | null {
  return (ICON_KEYS as readonly string[]).includes(value ?? '') ? (value as IconKey) : null;
}

// The seeded Categories' icons, by their seeded names. Migration 2 applies these, so never edit them:
// a change would need a new migration.
const DEFAULTS: Record<'expense' | 'income', Record<string, IconKey>> = {
  expense: {
    Food: 'food', Transport: 'bus', 'Load & Internet': 'wifi', Bills: 'receipt', Groceries: 'basket', Padala: 'send',
    Shopping: 'bag', Health: 'health', Fun: 'games', Other: 'other', Fees: 'fees',
  },
  income: { Salary: 'salary', Gift: 'gift', Refund: 'wallet', Other: 'other' },
};

/** The default icon for a Category still carrying its seeded name, or null. */
export function defaultIcon(type: 'expense' | 'income', name: string): IconKey | null {
  return Object.hasOwn(DEFAULTS[type], name) ? DEFAULTS[type][name] : null;
}

/** Every seeded name of one type, for the migration that fills in their icons. */
export const defaultIconNames = (type: 'expense' | 'income') => Object.keys(DEFAULTS[type]);
