import { InventoryImportItem } from './inventoryImport';
import { InventoryStore, InventoryLocker, InventoryBox } from './inventoryStores';

/** Plan the whole hierarchy before any write; only explicitly named locations are created. */
export function planImportLocations(rows: InventoryImportItem[], stores: InventoryStore[], lockers: InventoryLocker[], boxes: InventoryBox[], selectedStore: string) {
  const allStores = [...stores];
  const allLockers = [...lockers];
  const key = (name: string) => name.trim().toLowerCase();
  for (const row of rows) {
    const storeName = row.store?.trim();
    let store = storeName ? allStores.find(s => key(s.name) === key(storeName)) : allStores.find(s => s.id === selectedStore);
    if (!store && storeName) {
      store = { id: crypto.randomUUID(), name: storeName, sort_order: allStores.length };
      allStores.push(store);
    }
    if (!store) throw new Error(`Enter a Store name in the CSV for box “${row.box}”, or select an existing store.`);
    const lockerName = row.locker?.trim();
    if (lockerName && !allLockers.some(l => l.store_id === store.id && key(l.name) === key(lockerName))) {
      allLockers.push({ id: crypto.randomUUID(), name: lockerName, store_id: store.id, sort_order: allLockers.filter(l => l.store_id === store.id).length });
    }
  }
  const assignments = resolveImportLocations(rows, allStores, allLockers, boxes, selectedStore);
  return {
    stores: allStores.slice(stores.length),
    lockers: allLockers.slice(lockers.length),
    boxes: Array.from(assignments, ([name, location]) => ({ name, store_id: location.store, locker_id: location.locker })).filter(b => !boxes.some(existing => existing.name === b.name)),
  };
}

export function resolveImportLocations(rows:InventoryImportItem[],stores:InventoryStore[],lockers:InventoryLocker[],boxes:InventoryBox[],selectedStore:string) {
  const assignments=new Map<string,{store:string;locker:string}>();
  for(const row of rows) {
    const store=row.store?stores.find(s=>s.name.trim().toLowerCase()===row.store?.trim().toLowerCase()):stores.find(s=>s.id===selectedStore);
    if(!store) throw new Error(`Create store “${row.store ?? ''}” before importing.`);
    const existing=boxes.find(b=>b.name===row.box);
    const locker=row.locker?lockers.find(l=>l.store_id===store.id&&l.name.trim().toLowerCase()===row.locker?.trim().toLowerCase()):lockers.find(l=>l.id===existing?.locker_id&&l.store_id===store.id);
    if(!locker) throw new Error(`Choose or create a locker in “${store.name}” for box “${row.box}”.`);
    const prior=assignments.get(row.box);
    if((existing&&(existing.store_id!==store.id||existing.locker_id!==locker.id))||(prior&&(prior.store!==store.id||prior.locker!==locker.id))) throw new Error(`Box “${row.box}” belongs to another location. Move it in Manage locations first.`);
    assignments.set(row.box,{store:store.id,locker:locker.id});
  }
  return assignments;
}