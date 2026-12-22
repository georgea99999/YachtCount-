import { StockItem } from '@/types/inventory';
export interface InventoryStore { id: string; name: string; sort_order: number }
export interface InventoryLocker { id: string; name: string; store_id: string; sort_order: number }
export interface InventoryBox { name: string; store_id: string | null; locker_id?: string | null; sort_order?: number }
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
  return sortLocations(boxes.filter(b => !!store && b.store_id === store)).map(b => b.name);
}
export function itemsInStore(items: StockItem[], boxes: InventoryBox[], store: string) {
  if (!store) return [];
  const names = new Set(boxesInStore(boxes, store));
  return items.filter(i => names.has(i.box));
}

export function sortLocations<T extends { name: string; sort_order?: number }>(locations: T[]): T[] {
  return alphabetizeLocations(locations);
}
export function alphabetizeLocations<T extends { name: string }>(locations: T[]): T[] {
  return [...locations].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}));
}
export function orderedBoxNames(names: string[], boxes: InventoryBox[], lockers: InventoryLocker[]): string[] {
  // Lockers first (natural A–Z), then boxes within each locker, so lists follow the locker menu.
  const cmp = (a: string, b: string) => a.localeCompare(b,'en',{numeric:true,sensitivity:'base'});
  const lockerNames = new Map(lockers.map(l => [l.id, l.name]));
  const lockerOf = new Map(boxes.map(b => [b.name, b.locker_id ? lockerNames.get(b.locker_id) : undefined]));
  return [...names].sort((a,b)=>{
    const la = lockerOf.get(a), lb = lockerOf.get(b);
    if (la !== lb) {
      if (la === undefined) return 1;
      if (lb === undefined) return -1;
      const byLocker = cmp(la, lb);
      if (byLocker) return byLocker;
    }
    return cmp(a,b);
  });
}
