import { describe, expect, it } from 'vitest';
import { boxesInLocker, canDeleteLocation } from '@/lib/inventoryStores';
import { planImportLocations, resolveImportLocations } from '@/lib/inventoryLocationImport';
import { parseInventoryCsv } from '@/lib/inventoryImport';
const stores=[{id:'bosun',name:'Bosun store',sort_order:0},{id:'pool',name:'Pool store',sort_order:1}];
const lockers=[{id:'a',store_id:'bosun',name:'Locker A',sort_order:0},{id:'b',store_id:'bosun',name:'Locker B',sort_order:1}];
const boxes=[{name:'A1. BOX 3',store_id:'bosun',locker_id:'a'},{name:'A2. BOX 1',store_id:'bosun',locker_id:'a'},{name:'B1',store_id:'bosun',locker_id:'b'}];
describe('Store → Locker → Box rules',()=>{
 it('creates the CSV-named store, locker and box from an empty inventory',()=>{
   const plan=planImportLocations(parseInventoryCsv('Product,Store,Locker,Box,Qty\nTape,Bridge Stores,Bridge Port,Shelf 1,2'),[],[],[],'');
   expect(plan.stores).toHaveLength(1);
   expect(plan.stores[0].name).toBe('Bridge Stores');
   expect(plan.lockers).toEqual([{id:expect.any(String),name:'Bridge Port',store_id:plan.stores[0].id,sort_order:0}]);
   expect(plan.boxes).toEqual([{name:'Shelf 1',store_id:plan.stores[0].id,locker_id:plan.lockers[0].id}]);
 });
 it('reuses existing locations and deduplicates CSV stores and lockers',()=>{
   const plan=planImportLocations([{name:'Tape',quantity:2,store:' bosun STORE ',locker:' Locker A ',box:'A1. BOX 3'},{name:'Rope',quantity:1,store:'New Store',locker:'Port',box:'C1'},{name:'Brush',quantity:3,store:'new store',locker:'port',box:'C2'}],stores,lockers,boxes,'bosun');
   expect(plan.stores.map(s=>s.name)).toEqual(['New Store']);
   expect(plan.lockers.map(l=>l.name)).toEqual(['Port']);
   expect(plan.boxes.map(b=>b.name)).toEqual(['C1','C2']);
 });
 it('keeps identical locker names in different stores separate',()=>{
   const plan=planImportLocations([{name:'Tape',quantity:2,store:'Port Store',locker:'Shelf',box:'P1'},{name:'Rope',quantity:1,store:'Starboard Store',locker:'Shelf',box:'S1'}],[],[],[],'');
   expect(plan.stores).toHaveLength(2);
   expect(plan.lockers).toHaveLength(2);
   expect(plan.lockers[0].store_id).not.toBe(plan.lockers[1].store_id);
 });
 it('rejects conflicts involving newly planned locations before writes',()=>{
   expect(()=>planImportLocations([{name:'Tape',quantity:2,store:'New Store',locker:'Port',box:'Shared'},{name:'Rope',quantity:1,store:'New Store',locker:'Starboard',box:'Shared'}],[],[],[],'')).toThrow('another location');
   expect(stores).toHaveLength(2);
 });
 it('does not invent a missing locker or store',()=>{
   expect(()=>planImportLocations([{name:'Tape',quantity:2,store:'New Store',box:'New Box'}],[],[],[],'')).toThrow('Choose or create a locker');
   expect(()=>planImportLocations([{name:'Tape',quantity:2,locker:'Port',box:'New Box'}],[],[],[],'')).toThrow('Enter a Store name');
 });
 it('shows the two boxes inside Locker A only',()=>expect(boxesInLocker(boxes,'bosun','a')).toEqual(['A1. BOX 3','A2. BOX 1']));
 it('never creates or chooses a fallback locker',()=>expect(()=>resolveImportLocations([{name:'Tape',quantity:2,box:'New box'}],stores,lockers,boxes,'bosun')).toThrow('Choose or create a locker'));
 it('keeps locker and box separate in CSV',()=>expect(parseInventoryCsv('Product,Store,Locker,Box,Qty\nTape,Bosun store,Locker A,A1. BOX 3,2')[0]).toEqual({name:'Tape',store:'Bosun store',locker:'Locker A',box:'A1. BOX 3',quantity:2}));
 it('rejects an empty explicit locker',()=>expect(()=>parseInventoryCsv('Product,Locker,Box,Qty\nTape,,A1,2')).toThrow('locker name'));
 it('resolves a user-named locker to its store',()=>expect(resolveImportLocations([{name:'Tape',quantity:2,box:'New box',locker:'Locker A'}],stores,lockers,boxes,'bosun').get('New box')).toEqual({store:'bosun',locker:'a'}));
 it('rejects assigning the same box to two lockers before writes',()=>expect(()=>resolveImportLocations([{name:'Tape',quantity:2,box:'New',locker:'Locker A'},{name:'Rope',quantity:3,box:'New',locker:'Locker B'}],stores,lockers,boxes,'bosun')).toThrow('another location'));
 it('blocks deleting a box with inventory',()=>expect(canDeleteLocation('box','A1. BOX 3',stores,lockers,boxes,[{id:'1',name:'Tape',box:'A1. BOX 3',quantity:0}])).toBe(false));
 it('allows deleting an empty box',()=>expect(canDeleteLocation('box','A1. BOX 3',stores,lockers,boxes,[])).toBe(true));
 it('blocks deleting a locker containing boxes',()=>expect(canDeleteLocation('locker','a',stores,lockers,boxes,[])).toBe(false));
 it('allows deleting an empty locker',()=>expect(canDeleteLocation('locker','a',stores,lockers,[],[])).toBe(true));
 it('blocks deleting a store containing lockers',()=>expect(canDeleteLocation('store','bosun',stores,lockers,[],[])).toBe(false));
 it('allows deleting an empty store when another remains',()=>expect(canDeleteLocation('store','pool',stores,lockers,boxes,[])).toBe(true));
 it('keeps the final store',()=>expect(canDeleteLocation('store','bosun',[stores[0]],[],[],[])).toBe(false));
});