import { describe, expect, it } from 'vitest';
import { orderedBoxNames, sortLocations } from '@/lib/inventoryStores';
import { lockersForLabelSheet } from '@/lib/lockerQr';

describe('automatic natural location order', () => {
  it('sorts stores naturally ignoring saved positions without mutating input', () => {
    const locations=[{name:'Store 10',sort_order:1},{name:'store 2',sort_order:3},{name:'Store 1',sort_order:2}];
    expect(sortLocations(locations).map(l=>l.name)).toEqual(['Store 1','store 2','Store 10']);
    expect(locations.map(l=>l.name)).toEqual(['Store 10','store 2','Store 1']);
  });
  it('automatically inserts new and renamed lockers in natural A–Z order', () => {
    expect(sortLocations([{name:'Locker 10',sort_order:0},{name:'Locker 2',sort_order:20},{name:'Locker 1',sort_order:30}]).map(l=>l.name)).toEqual(['Locker 1','Locker 2','Locker 10']);
  });
  it('lists boxes locker by locker in the locker menu order, then naturally within each locker', () => {
    const lockers=[{id:'a',name:'Locker A',store_id:'store',sort_order:2},{id:'loose',name:'Bosun Loose',store_id:'store',sort_order:1}];
    const boxes=[{name:'A10',store_id:'store',locker_id:'a',sort_order:1},{name:'A1',store_id:'store',locker_id:'a',sort_order:2},{name:'Loose 2',store_id:'store',locker_id:'loose',sort_order:0},{name:'Loose 1',store_id:'store',locker_id:'loose',sort_order:0}];
    expect(orderedBoxNames(['A10','Loose 2','A1','Loose 1'],boxes,lockers)).toEqual(['Loose 1','Loose 2','A1','A10']);
    expect(boxes[0].locker_id).toBe('a');
  });
  it('prints labels alphabetically for only the chosen store', () => {
    const store={id:'s',name:'Store',sort_order:0};
    expect(lockersForLabelSheet(store,[{id:'a',name:'A',store_id:'s',sort_order:2},{id:'z',name:'Z',store_id:'s',sort_order:1},{id:'other',name:'Other',store_id:'x',sort_order:0}]).map(l=>l.id)).toEqual(['a','z']);
  });
});
