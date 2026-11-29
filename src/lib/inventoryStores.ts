import { StockItem } from '@/types/inventory';
export interface InventoryStore { id: string; name: string; sort_order: number }
export interface InventoryBox { name: string; store_id: string | null }
export function boxesInStore(boxes: InventoryBox[], store: string) {
  return boxes.filter(b => !store || (store === 'unassigned' ? !b.store_id : b.store_id === store)).map(b => b.name).sort((a,b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));
}
export function itemsInStore(items: StockItem[], boxes: InventoryBox[], store: string) {
  if (!store) return items;
  const names = new Set(boxesInStore(boxes, store));
  return items.filter(i => names.has(i.box));
}
