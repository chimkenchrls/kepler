import { categoryGrid } from './picker';

const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i + 1}` }));
const ids = (items: { id: string }[]) => items.map((c) => c.id);

describe('categoryGrid', () => {
  test('collapsed: the first 7 in order, and More with how many are hidden', () => {
    const grid = categoryGrid(list(11), null, false);
    expect(ids(grid.shown)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']);
    expect(grid.more).toBe(4);
  });

  test('a picked Category among the first 7 changes nothing', () => {
    expect(ids(categoryGrid(list(11), 'c3', false).shown)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']);
  });

  test('a picked Category from further down takes the 7th slot', () => {
    const grid = categoryGrid(list(11), 'c10', false);
    expect(ids(grid.shown)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c10']);
    expect(grid.more).toBe(4);
  });

  test('a picked id not in the list (e.g. another kind) is ignored', () => {
    expect(ids(categoryGrid(list(11), 'x', false).shown)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']);
  });

  test('expanded: every Category, still with the toggle', () => {
    const grid = categoryGrid(list(11), 'c10', true);
    expect(ids(grid.shown)).toEqual(ids(list(11)));
    expect(grid.more).toBe(4);
  });

  test('8 or fewer: all of them and no More tile', () => {
    for (const n of [0, 4, 8]) {
      const grid = categoryGrid(list(n), null, false);
      expect(ids(grid.shown)).toEqual(ids(list(n)));
      expect(grid.more).toBeNull();
    }
  });

  test('9 is the first size with a More tile', () => {
    expect(categoryGrid(list(9), null, false).more).toBe(2);
  });
});
