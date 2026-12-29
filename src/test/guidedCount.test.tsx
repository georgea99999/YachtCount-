import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StockTakeMode from '@/components/inventory/StockTakeMode';
import { steppedCount, untouchedCountItems } from '@/lib/guidedCount';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
afterEach(cleanup);
const items = [
  { id: 'rope', name: 'Rope', quantity: 5, box: 'A1' },
  { id: 'gloves', name: 'Gloves', quantity: 4, box: 'A1' },
  { id: 'brush', name: 'Brush', quantity: 2, box: 'B1' },
];

const locations = { selectedStore: 'bosun', stores: [{ id: 'bosun', name: 'Bosun Store', sort_order: 0 }], storeBoxes: [{ name: 'A1', store_id: 'bosun' }, { name: 'B1', store_id: 'bosun' }] };

describe('guided counting speed-ups', () => {
  it('batch confirms only untouched items, retaining explicit counts and drafts', () => {
    expect(untouchedCountItems(items, { rope: 0 }, { gloves: '3' }).map(item => item.id)).toEqual(['brush']);
  });
  it('steps from expected or a draft, with a zero floor', () => {
    expect(steppedCount(undefined, undefined, 5, 1)).toBe(6);
    expect(steppedCount('3', undefined, 5, -1)).toBe(2);
    expect(steppedCount('', 0, 5, -1)).toBe(0);
  });
  it('confirms the current box without overwriting a count or touching another box', () => {
    const save = vi.fn();
    render(<StockTakeMode {...locations} open onOpenChange={vi.fn()} items={items} onSetQuantity={save} />);
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Gloves count' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm all expected' }));
    expect(screen.getByLabelText('Counted Gloves')).toHaveValue(3);
    expect(screen.getByLabelText('Counted Rope')).toHaveValue(5);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('gloves', 3);
    fireEvent.click(screen.getByTitle('Next box'));
    expect(screen.getByLabelText('Counted Brush')).toHaveValue(null);
  });
  it('does not batch overwrite a partially typed draft', () => {
    render(<StockTakeMode {...locations} open onOpenChange={vi.fn()} items={items} onSetQuantity={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Counted Gloves'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm all expected' }));
    expect(screen.getByLabelText('Counted Gloves')).toHaveValue(1);
    expect(screen.getByLabelText('Counted Rope')).toHaveValue(5);
    expect(screen.getByText('1 of 3 items counted')).toBeInTheDocument();
  });
});