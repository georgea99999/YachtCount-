import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import StoreManagement from '@/components/inventory/StoreManagement';

vi.mock('@/lib/lockerQr', () => ({ printLockerLabel: vi.fn(), printLockerLabels: vi.fn() }));
afterEach(cleanup);
const ok=async()=>true;
const show=()=>render(<StoreManagement open onOpenChange={()=>{}}
  stores={[{id:'z',name:'Zulu Store',sort_order:0},{id:'a',name:'Alpha Store',sort_order:2}]}
  lockers={[{id:'l10',name:'Locker 10',store_id:'a',sort_order:0},{id:'l2',name:'Locker 2',store_id:'a',sort_order:2}]}
  boxes={[{name:'A10',store_id:'a',locker_id:'l2',sort_order:0},{name:'A2',store_id:'a',locker_id:'l2',sort_order:2},{name:'A1',store_id:'a',locker_id:'l2',sort_order:3},{name:'Z9',store_id:'a',locker_id:'l10',sort_order:1}]}
  saveStore={ok} saveLocker={ok} assignBox={ok} createBox={ok} deleteLocation={ok} renameLocationBox={ok}/>);
describe('automatic location management sorting',()=>{
  it('shows stores, lockers and boxes in natural order despite legacy positions',()=>{
    show();
    const text=screen.getByRole('dialog').textContent!;
    expect(text.indexOf('Alpha Store')).toBeLessThan(text.indexOf('Zulu Store'));
    expect(text.indexOf('Locker 2')).toBeLessThan(text.indexOf('Locker 10'));
    const boxNames=within(screen.getByRole('region',{name:'Boxes / shelves'})).getAllByText(/^A(1|2|10)$/).map(e=>e.textContent);
    expect(boxNames).toEqual(['A1','A2','A10']);
  });
  it('lists only the boxes of the locker that is opened',()=>{
    show();
    const boxes=screen.getByRole('region',{name:'Boxes / shelves'});
    expect(within(boxes).queryByText('Z9')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:/^Locker 10/}));
    expect(within(boxes).getByText('Z9')).toBeTruthy();
    expect(within(boxes).queryByText('A1')).toBeNull();
  });
});
