const FIRST = 7;

/**
 * Which Categories the entry form's grid shows. Collapsed, it's the first 7 in the user's order, and the
 * picked one always shows: from further down, it takes the 7th slot. `more` is how many the More tile
 * hides, or null when the list fits (8 or fewer) and there's no More/Less tile at all.
 */
export function categoryGrid<T extends { id: string }>(items: readonly T[], pickedId: string | null, expanded: boolean): { shown: T[]; more: number | null } {
  if (items.length <= FIRST + 1) return { shown: [...items], more: null };
  const more = items.length - FIRST;
  if (expanded) return { shown: [...items], more };
  const first = items.slice(0, FIRST);
  const picked = items.find((c) => c.id === pickedId);
  return { shown: !picked || first.includes(picked) ? first : [...items.slice(0, FIRST - 1), picked], more };
}
