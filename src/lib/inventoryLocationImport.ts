import { InventoryImportItem } from './inventoryImport';
import { InventoryStore, InventoryLocker, InventoryBox } from './inventoryStores';

export function resolveImportLocations(rows:InventoryImportItem[],stores:InventoryStore[],lockers:InventoryLocker[],boxes:InventoryBox[],selectedStore:string) {
  const assignments=new Map<string,{store:string;locker:string}>();
  for(const row of rows) {
    const store=row.store?stores.find(s=>s.name.toLowerCase()===row.store?.toLowerCase()):stores.find(s=>s.id===selectedStore);
    if(!store) throw new Error(`Create store “${row.store ?? ''}” before importing.`);
    const existing=boxes.find(b=>b.name===row.box);
    const locker=row.locker?lockers.find(l=>l.store_id===store.id&&l.name.toLowerCase()===row.locker?.toLowerCase()):lockers.find(l=>l.id===existing?.locker_id&&l.store_id===store.id);
    if(!locker) throw new Error(`Choose or create a locker in “${store.name}” for box “${row.box}”.`);
    const prior=assignments.get(row.box);
    if((existing&&(existing.store_id!==store.id||existing.locker_id!==locker.id))||(prior&&(prior.store!==store.id||prior.locker!==locker.id))) throw new Error(`Box “${row.box}” belongs to another location. Move it in Manage locations first.`);
    assignments.set(row.box,{store:store.id,locker:locker.id});
  }
  return assignments;
}