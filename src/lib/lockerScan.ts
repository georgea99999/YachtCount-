import { z } from 'zod';
import { lockerLink, resolveLockerLink } from './lockerQr';
import type { InventoryStore, InventoryLocker } from './inventoryStores';

export function resolveLockerScan(text: string, stores: InventoryStore[], lockers: InventoryLocker[]) {
  try {
    const url = new URL(text.trim());
    if (url.origin !== new URL(lockerLink('', '')).origin || url.pathname !== '/' || url.username || url.password) return null;
    if (url.searchParams.getAll('store').length !== 1 || url.searchParams.getAll('locker').length !== 1) return null;
    if (!z.string().uuid().safeParse(url.searchParams.get('store')).success || !z.string().uuid().safeParse(url.searchParams.get('locker')).success) return null;
    return resolveLockerLink(url.searchParams, stores, lockers);
  } catch { return null; }
}