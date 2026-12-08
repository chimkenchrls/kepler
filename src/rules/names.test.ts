import { kindOf, tidyName } from './names';

test.each([
  ['gcash', 'GCash'], ['GCASH', 'GCash'], ['Gcash', 'GCash'], ['maya', 'Maya'], ['bpi savings', 'BPI Savings'],
  ['  emergency   fund ', 'Emergency Fund'], ['ñora', 'Ñora'], ['iPhone', 'iPhone'], ['ATM', 'ATM'], ['load & internet', 'Load & Internet'], ['   ', ''],
])('tidyName: %p is saved as %p', (typed, saved) => expect(tidyName(typed)).toBe(saved));

test.each([
  ['Gcash', 'gcash'], ['my maya', 'maya'], ['bpi savings', 'bank'], ['cash', 'cash'], ['Cash sa BPI', 'bank'], ['Ipon', null], ['', null],
])('kindOf: %p is %p', (name, kind) => expect(kindOf(name)).toBe(kind));
