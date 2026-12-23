import type { SavedCategory, SavedItem } from './savedItemsMock';

// Order used everywhere a list is shown or turned into quick picks (D46):
// pinned first, then most used, then A to Z so the order never jumps.
export function orderSaved<T extends { name: string; usage: number; pin: boolean }>(items: T[]): T[] {
  return items
    .slice()
    .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.usage - a.usage || a.name.localeCompare(b.name));
}

/** The top terms that become quick picks on the pad. */
export function topQuickPicks(items: SavedItem[], n: number): string[] {
  return orderSaved(items).slice(0, n).map((i) => i.name);
}

export const QUICK_PICK_COUNT: Record<SavedCategory, number> = { complaint: 6, dx: 5, advice: 4 };

/** Search by text and "whose" filter. Case-insensitive. */
export function filterSaved(items: SavedItem[], q: string, whose: 'all' | 'me' | 'hosp'): SavedItem[] {
  const needle = q.trim().toLowerCase();
  return items.filter((i) => (!needle || i.name.toLowerCase().includes(needle)) && (whose === 'all' || i.source === whose));
}

/** Quick picks on the pad: pinned first, then most used (D46). Only reorders; nothing is saved or removed. */
export function orderQuickPicks<T extends { name: string; usageCount?: number }>(items: T[], cat: SavedCategory, pins: Record<string, true>): T[] {
  return orderSaved(items.map((i) => ({ i, name: i.name, usage: i.usageCount ?? 0, pin: !!pins[`${cat}:${i.name.trim().toLowerCase()}`] }))).map((x) => x.i);
}
