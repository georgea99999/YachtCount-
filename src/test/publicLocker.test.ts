import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPublicLocker } from '@/lib/publicLocker';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
const store = 'f846df14-5ffb-48b6-a3cd-882727bbde69';
const locker = '5629f0ce-650e-4135-b35f-2932d64bda08';
describe('public read-only locker access', () => {
  beforeEach(() => rpc.mockReset());
  it('requests the exact locker and store without requiring a crew session', async () => {
    const data = { vessel_name: 'M/Y Yacht Count', store_name: 'Bosun Store', locker_name: 'Locker A', boxes: [{ id: 'box-a', name: 'A1', items: [{ id: 'rope', name: 'Rope', quantity: 7, min_quantity: 2, brand: null, size: null }] }] };
    rpc.mockResolvedValue({ data, error: null });
    expect(await loadPublicLocker(store, locker)).toEqual(data);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('public_locker_inventory', { p_store_id: store, p_locker_id: locker });
  });
  it('sorts QR boxes naturally even when the server returns legacy positions', async () => {
    rpc.mockResolvedValue({ data: { vessel_name: 'Yacht', store_name: 'Store', locker_name: 'Locker', boxes: ['A10','A2','A1'].map(name=>({id:name,name,items:[]})) }, error: null });
    expect((await loadPublicLocker(store,locker))?.boxes.map(box=>box.name)).toEqual(['A1','A2','A10']);
  });
  it('rejects invalid or missing QR IDs without requesting inventory', async () => {
    expect(await loadPublicLocker(store, null)).toBeNull();
    expect(await loadPublicLocker('invalid', locker)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
  it('does not invent inventory when the server rejects a mismatched or inactive locker', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await loadPublicLocker(store, locker)).toBeNull();
  });
  it('reports failed reads instead of showing stale or fabricated quantities', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'network' } });
    await expect(loadPublicLocker(store, locker)).rejects.toThrow('Unable to load this locker');
  });
});