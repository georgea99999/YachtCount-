import { describe, expect, it } from 'vitest';
import { lockerLink, resolveLockerLink } from '@/lib/lockerQr';

const stores = [{ id:'bosun-store', name:'Bosun Store', sort_order:0 }];
const lockers = [{ id:'locker-a', name:'Locker A', store_id:'bosun-store', sort_order:0 }];
describe('locker QR links', () => {
  it('opens Bosun Store and Locker A using stable IDs', () => {
    const url = new URL(lockerLink('bosun-store','locker-a'));
    expect(url.origin).toBe('https://yachtcount.lovable.app');
    expect(resolveLockerLink(url.searchParams,stores,lockers)).toEqual({ store:'bosun-store',locker:'locker-a' });
  });
  it('rejects an inaccessible locker or mismatched store', () => {
    expect(resolveLockerLink(new URLSearchParams('store=other&locker=locker-a'),stores,lockers)).toBeNull();
    expect(resolveLockerLink(new URLSearchParams('store=bosun-store&locker=other'),stores,lockers)).toBeNull();
  });
  it('still resolves after renaming the locker', () => {
    expect(resolveLockerLink(new URL(lockerLink('bosun-store','locker-a')).searchParams, stores, [{...lockers[0],name:'Tools'}])?.locker).toBe('locker-a');
  });
});