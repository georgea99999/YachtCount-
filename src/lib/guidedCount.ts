import type { StockItem } from '@/types/inventory';

// Only untouched items may be batch confirmed; explicit counts and unfinished drafts win.
export function untouchedCountItems(items: StockItem[], counted: Record<string, number>, drafts: Record<string, string>) {
  return items.filter(item => counted[item.id] === undefined && !drafts[item.id]?.trim());
}

export function steppedCount(raw: string | undefined, counted: number | undefined, expected: number, delta: number) {
  const draft = raw?.trim() ? Number(raw) : NaN;
  return Math.max(0, Math.floor((Number.isFinite(draft) ? draft : counted ?? expected) + delta));
}