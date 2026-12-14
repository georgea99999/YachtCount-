import { describe, expect, it } from 'vitest';
import { lockerLink, resolveLockerLink, lockersForLabelSheet, lockerLabelSheetHtml } from '@/lib/lockerQr';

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
  it('prints every locker in the selected store only, in natural alphabetical order', async () => {
    const locations = [
      {...lockers[0], id:'a10', name:'Locker 10'},
      {...lockers[0], id:'other', store_id:'other-store'},
      {...lockers[0], id:'a2', name:'Locker 2'},
      {...lockers[0], id:'a1', name:'Locker 1'},
    ];
    expect(lockersForLabelSheet(stores[0], locations).map(l=>l.id)).toEqual(['a1','a2','a10']);
    const html = await lockerLabelSheetHtml(stores[0], locations, 'M/Y Test');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('.qr-label')).toHaveLength(3);
    expect(doc.querySelectorAll('.qr-label svg')).toHaveLength(3);
  });
  it('keeps labels together in sheets of four, including the last partial sheet', async () => {
    const locations = Array.from({length:9}, (_,i)=>({...lockers[0],id:`l${i}`,name:`Locker ${i}`}));
    const doc = new DOMParser().parseFromString(await lockerLabelSheetHtml(stores[0], locations, 'M/Y Test'), 'text/html');
    expect(Array.from(doc.querySelectorAll('.qr-sheet')).map(p=>p.querySelectorAll('.qr-label').length)).toEqual([4,4,1]);
  });
  it('refuses an empty store rather than printing a blank sheet', async () => {
    await expect(lockerLabelSheetHtml(stores[0], [], 'Test')).rejects.toThrow('This store has no lockers to print.');
  });
});