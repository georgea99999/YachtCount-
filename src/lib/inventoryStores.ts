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
  return [...locations].sort((a,b)=>(a.sort_order ?? 0)-(b.sort_order ?? 0) || a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}));
}
export function alphabetizeLocations<T extends { name: string }>(locations: T[]): T[] {
  return [...locations].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}));
}
export function moveLocation(ids: string[], id: string, position: number): string[] {
  if (!ids.includes(id) || !Number.isInteger(position) || position < 1 || position > ids.length) throw new Error('Choose a valid position');
  const next=ids.filter(value=>value!==id); next.splice(position-1,0,id); return next;
}
export function orderedBoxNames(names: string[], boxes: InventoryBox[], lockers: InventoryLocker[]): string[] {
  const lockerOrder=new Map(sortLocations(lockers).map((l,index)=>[l.id,index]));
  const byName=new Map(boxes.map(b=>[b.name,b]));
  return [...names].sort((a,b)=>{
    const x=byName.get(a), y=byName.get(b);
    return (lockerOrder.get(x?.locker_id ?? '') ?? Number.MAX_SAFE_INTEGER)-(lockerOrder.get(y?.locker_id ?? '') ?? Number.MAX_SAFE_INTEGER)
      || (x?.sort_order ?? 0)-(y?.sort_order ?? 0) || a.localeCompare(b,'en',{numeric:true,sensitivity:'base'});
  });
}
