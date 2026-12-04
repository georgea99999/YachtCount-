import { StockItem } from '@/types/inventory';
export interface InventoryStore { id: string; name: string; sort_order: number }
export interface InventoryLocker { id: string; name: string; store_id: string; sort_order: number }
export interface InventoryBox { name: string; store_id: string | null; locker_id?: string | null }
export function boxesInLocker(boxes: InventoryBox[], store: string, locker: string) {
  if (!store || !locker) return [];
  return boxesInStore(boxes.filter(b => b.locker_id === locker), store);
}
export function canDeleteLocation(type: 'store' | 'locker' | 'box', id: string, stores: InventoryStore[], lockers: InventoryLocker[], boxes: InventoryBox[], items: StockItem[]) {
  if (type === 'store') return stores.length > 1 && !lockers.some(l => l.store_id === id) && !boxes.some(b => b.store_id === id);
  if (type === 'locker') return !boxes.some(b => b.locker_id === id);
  return !items.some(i => i.box === id);
}
export function boxesInStore(boxes: InventoryBox[], store: string) {
  return boxes.filter(b => !store || (store === 'unassigned' ? !b.store_id : b.store_id === store)).map(b => b.name).sort((a,b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));
}
export function itemsInStore(items: StockItem[], boxes: InventoryBox[], store: string) {
  if (!store) return items;
  const names = new Set(boxesInStore(boxes, store));
  return items.filter(i => names.has(i.box));
}
