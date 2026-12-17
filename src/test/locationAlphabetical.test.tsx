import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import StoreManagement from '@/components/inventory/StoreManagement';

vi.mock('@/lib/lockerQr', () => ({ printLockerLabel: vi.fn(), printLockerLabels: vi.fn() }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('a')}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  SelectContent: () => null,
  SelectItem: () => null,
  SelectValue: () => null,
}));
afterEach(cleanup);
function setup() {
  const reorderLocation=vi.fn().mockResolvedValue(true);
  const ok=async()=>true;
  render(<StoreManagement open onOpenChange={()=>{}} reorderLocation={reorderLocation}
    stores={[{id:'s',name:'Zulu',sort_order:1},{id:'x',name:'Alpha',sort_order:2}]}
    lockers={[{id:'b',name:'Locker 10',store_id:'s',sort_order:1},{id:'a',name:'Locker 2',store_id:'s',sort_order:2},{id:'other',name:'Other',store_id:'x',sort_order:0}]}
    boxes={[{name:'A10',store_id:'s',locker_id:'a'},{name:'A2',store_id:'s',locker_id:'a'},{name:'A1',store_id:'s',locker_id:'a'},{name:'B1',store_id:'s',locker_id:'b'}]}
    saveStore={ok} saveLocker={ok} assignBox={ok} createBox={ok} deleteLocation={ok} renameLocationBox={ok}/>);
  return reorderLocation;
}
describe('one-tap location alphabetical sorting',()=>{
  it('saves every store in alphabetical order',async()=>{
    const reorder=setup();
    fireEvent.click(screen.getByRole('button',{name:'Sort stores A–Z'}));
    await waitFor(()=>expect(reorder).toHaveBeenCalledWith('store','x',['x','s']));
  });
  it('sorts only lockers in the selected store naturally',async()=>{
    const reorder=setup();
    fireEvent.click(screen.getByRole('button',{name:'Sort lockers A–Z'}));
    await waitFor(()=>expect(reorder).toHaveBeenCalledWith('locker','a',['a','b']));
  });
  it('requires a selected locker and sorts all its boxes even when search hides some',async()=>{
    const reorder=setup();
    expect(screen.getByRole('button',{name:'Sort boxes A–Z'})).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Manage location locker'));
    fireEvent.change(screen.getByLabelText('Search box locations'),{target:{value:'A10'}});
    fireEvent.click(screen.getByRole('button',{name:'Sort boxes A–Z'}));
    await waitFor(()=>expect(reorder).toHaveBeenCalledWith('box','A1',['A1','A2','A10']));
  });
});