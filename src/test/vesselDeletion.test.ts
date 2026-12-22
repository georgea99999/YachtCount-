import { describe, expect, it, vi } from 'vitest';
import { deleteVessel, type VesselDeletionSteps } from '../../supabase/functions/_shared/vesselDeletion';

const steps = (over: Partial<VesselDeletionSteps> = {}) => ({
  crewIds: vi.fn(async () => ['crew-1', 'crew-2']),
  filePaths: vi.fn(async () => Array.from({ length: 150 }, (_, i) => `v/file-${i}`)),
  deleteData: vi.fn(async () => true),
  removeFiles: vi.fn(async () => true),
  deleteAccount: vi.fn(async () => true),
  ...over,
});

describe('permanent vessel deletion', () => {
  it('removes the vessel records, then its files and every crew login', async () => {
    const s = steps();
    expect(await deleteVessel(s)).toBe('ok');
    expect(s.deleteData).toHaveBeenCalledTimes(1);
    expect(s.removeFiles.mock.calls.map(c => c[0].length)).toEqual([100, 50]);
    expect(s.deleteAccount.mock.calls.map(c => c[0])).toEqual(['crew-1', 'crew-2']);
    expect(s.deleteData.mock.invocationCallOrder[0]).toBeLessThan(s.deleteAccount.mock.invocationCallOrder[0]);
  });

  it('leaves crew logins and files untouched when the vessel records cannot be deleted', async () => {
    const s = steps({ deleteData: vi.fn(async () => false) });
    expect(await deleteVessel(s)).toBe('failed');
    expect(s.removeFiles).not.toHaveBeenCalled();
    expect(s.deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes nothing when the crew list cannot be read', async () => {
    const s = steps({ crewIds: vi.fn(async () => null) });
    expect(await deleteVessel(s)).toBe('failed');
    expect(s.deleteData).not.toHaveBeenCalled();
  });

  it('reports an incomplete clean-up when a crew login cannot be removed', async () => {
    const s = steps({ deleteAccount: vi.fn(async id => id !== 'crew-1') });
    expect(await deleteVessel(s)).toBe('incomplete');
    expect(s.deleteAccount).toHaveBeenCalledTimes(2);
  });
});
