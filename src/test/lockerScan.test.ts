import { describe, expect, it } from 'vitest';
import { resolveLockerScan } from '@/lib/lockerScan';
import { lockerLink } from '@/lib/lockerQr';

const store = '11111111-1111-4111-8111-111111111111';
const locker = '22222222-2222-4222-8222-222222222222';
const stores = [{ id: store, name: 'Bosun Store', sort_order: 0 }];
const lockers = [{ id: locker, store_id: store, name: 'Locker A', sort_order: 0 }];
describe('in-app locker resolution', () => {
  it('resolves printed links against the signed-in vessel, even after rename', () => {
    expect(resolveLockerScan(lockerLink(store, locker), stores, lockers)).toEqual({ store, locker });
    expect(resolveLockerScan(lockerLink(store, locker), stores, [{ ...lockers[0], name: 'Renamed' }])).toEqual({ store, locker });
  });
  it('rejects other vessels and mismatched location pairs', () => {
    expect(resolveLockerScan(lockerLink(store, locker), stores, [])).toBeNull();
    expect(resolveLockerScan(lockerLink(locker, locker), stores, lockers)).toBeNull();
  });
  it('rejects external, malformed and ambiguous QR codes without following links', () => {
    for (const text of ['hello', 'javascript:alert(1)', lockerLink(store, locker).replace('yachtcount.lovable.app', 'example.com'), lockerLink(store, locker) + '&store=' + store, lockerLink('bad', locker)]) {
      expect(resolveLockerScan(text, stores, lockers)).toBeNull();
    }
  });
});