import { describe, it, expect } from 'vitest';
import { boxesInStore, itemsInStore } from '@/lib/inventoryStores';
const boxes=[{name:'BS 10',store_id:'bosun'},{name:'BS 2',store_id:'bosun'},{name:'Bridge 1',store_id:'bridge'},{name:'Old locker',store_id:null}];
const items=boxes.map((b,index)=>({id:String(index),name:'Tape',box:b.name,quantity:index}));
describe('Store → Box → Items',()=>{
 it('shows only Bosun store boxes in natural alphabetical order',()=>{expect(boxesInStore(boxes,'bosun')).toEqual(['BS 2','BS 10']);});
 it('scopes stock to its inherited box store',()=>{expect(itemsInStore(items,boxes,'bridge').map(i=>i.box)).toEqual(['Bridge 1']);});
 it('preserves legacy inventory as unassigned rather than guessing locations',()=>{expect(itemsInStore(items,boxes,'unassigned').map(i=>i.box)).toEqual(['Old locker']);});
 it('all stores includes every item',()=>{expect(itemsInStore(items,boxes,'')).toHaveLength(4);});
 it('handles more than 100 boxes and thousands of products',()=>{const many=Array.from({length:120},(_,i)=>({name:`BS ${i}`,store_id:'bosun'}));const stock=Array.from({length:2400},(_,i)=>({id:String(i),name:'Rope',quantity:1,box:`BS ${i%120}`}));expect(boxesInStore(many,'bosun')).toHaveLength(120);expect(itemsInStore(stock,many,'bosun')).toHaveLength(2400);});
});
