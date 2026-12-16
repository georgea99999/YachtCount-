import { describe, expect, it } from 'vitest';
import { alphabetizeLocations, moveLocation, orderedBoxNames, sortLocations } from '@/lib/inventoryStores';
import { lockersForLabelSheet } from '@/lib/lockerQr';

describe('chosen location order', () => {
  it('alphabetizes naturally regardless of saved positions without mutating input', () => {
    const locations=[{name:'A10',sort_order:1},{name:'a2',sort_order:3},{name:'A1',sort_order:2}];
    expect(alphabetizeLocations(locations).map(l=>l.name)).toEqual(['A1','a2','A10']);
    expect(locations.map(l=>l.name)).toEqual(['A10','a2','A1']);
  });
  it('moves a location to any selected position without mutating its siblings', () => {
    const ids=['a','b','c'];
    expect(moveLocation(ids,'c',1)).toEqual(['c','a','b']);
    expect(moveLocation(ids,'a',3)).toEqual(['b','c','a']);
    expect(ids).toEqual(['a','b','c']);
  });
  it('rejects an unknown location or a position outside its sibling list', () => {
    expect(()=>moveLocation(['a','b'],'other',1)).toThrow();
    expect(()=>moveLocation(['a','b'],'a',0)).toThrow();
    expect(()=>moveLocation(['a','b'],'a',3)).toThrow();
  });
  it('prioritizes saved positions over names and retains natural name order for ties', () => {
    expect(sortLocations([{name:'Store A',sort_order:2},{name:'Store Z',sort_order:1}]).map(s=>s.name)).toEqual(['Store Z','Store A']);
    expect(sortLocations([{name:'Box 10'},{name:'Box 2'}]).map(s=>s.name)).toEqual(['Box 2','Box 10']);
  });
  it('orders boxes within the chosen locker order without changing their parents', () => {
    const lockers=[{id:'a',name:'Locker A',store_id:'store',sort_order:2},{id:'z',name:'Locker Z',store_id:'store',sort_order:1}];
    const boxes=[{name:'A1',store_id:'store',locker_id:'a',sort_order:1},{name:'Z1',store_id:'store',locker_id:'z',sort_order:2},{name:'Z2',store_id:'store',locker_id:'z',sort_order:1}];
    expect(orderedBoxNames(['A1','Z1','Z2'],boxes,lockers)).toEqual(['Z2','Z1','A1']);
    expect(boxes[0].locker_id).toBe('a');
  });
  it('prints labels in the saved locker order for only the chosen store', () => {
    const store={id:'s',name:'Store',sort_order:0};
    expect(lockersForLabelSheet(store,[{id:'a',name:'A',store_id:'s',sort_order:2},{id:'z',name:'Z',store_id:'s',sort_order:1},{id:'other',name:'Other',store_id:'x',sort_order:0}]).map(l=>l.id)).toEqual(['z','a']);
  });
});