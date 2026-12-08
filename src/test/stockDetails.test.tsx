import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import StockItemRow from '@/components/inventory/StockItem';

const { update, eq } = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ update }) } }));
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setup(canDelete = true) {
  update.mockReturnValue({ eq });
  eq.mockResolvedValue({ error: null });
  const edit = vi.fn();
  const remove = vi.fn();
  render(<StockItemRow item={{ id: 'stock-1', name: 'Deck brush', box: 'Locker', quantity: 5, minQuantity: 3 }}
    onUpdateQuantity={vi.fn()} onUpdateQuantityDirect={vi.fn()} onDelete={remove} onEditItem={edit} canDelete={canDelete} allBoxNames={['Locker']}
    usageHistory={[{ itemName: 'Deck brush', box: 'Locker', quantity: 2, date: '2026-11-12T09:00:00Z', actorUsername: 'John Smith' }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage Deck brush' }));
  return { edit, remove };
}

function setupLocations() {
  update.mockReturnValue({ eq });
  eq.mockResolvedValue({ error: null });
  const edit = vi.fn();
  const createBox = vi.fn().mockResolvedValue(true);
  render(<StockItemRow item={{ id: 'stock-1', name: 'Deck brush', box: 'A1', quantity: 5 }}
    onUpdateQuantity={vi.fn()} onUpdateQuantityDirect={vi.fn()} onDelete={vi.fn()} onEditItem={edit}
    stores={[{ id: 'store-1', name: 'Bosun Store', sort_order: 0 }]}
    lockers={[{ id: 'locker-a', name: 'Locker A', store_id: 'store-1', sort_order: 0 }, { id: 'locker-b', name: 'Locker B', store_id: 'store-1', sort_order: 1 }]}
    storeBoxes={[{ name: 'A1', store_id: 'store-1', locker_id: 'locker-a' }, { name: 'B1', store_id: 'store-1', locker_id: 'locker-b' }]}
    onCreateBox={createBox} />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage Deck brush' }));
  return { edit, createBox };
}

describe('desktop product details', () => {
  it('saves brand and size separately from the product name', async () => {
    const { edit } = setup();
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'Flitz' } });
    fireEvent.change(screen.getByLabelText('Size / Unit'), { target: { value: '500ml' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(edit).toHaveBeenCalledWith('stock-1', { name: 'Deck brush', box: 'Locker', brand: 'Flitz', size: '500ml' }));
  });
  it('saves edited product details and minimum through the existing paths', async () => {
    const { edit } = setup();
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Soft deck brush' } });
    fireEvent.change(screen.getByLabelText('Minimum stock alert'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(edit).toHaveBeenCalledWith('stock-1', { name: 'Soft deck brush', box: 'Locker' }));
    expect(update).toHaveBeenCalledWith({ min_quantity: 4 });
    expect(eq).toHaveBeenCalledWith('id', 'stock-1');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('restores a blank product name while saving other fields on close', async () => {
    const { edit } = setup();
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'Flitz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(edit).toHaveBeenCalledWith('stock-1', { name: 'Deck brush', box: 'Locker', brand: 'Flitz' }));
  });

  it('retains edits after a failed save and retries before closing', async () => {
    const { edit } = setup();
    edit.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined);
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'Flitz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Brand')).toHaveValue('Flitz');
    fireEvent.click(screen.getByRole('button', { name: 'Retry saving' }));
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('collapses long quantity history behind a chevron toggle', async () => {
    update.mockReturnValue({ eq });
    eq.mockResolvedValue({ error: null });
    const usageHistory = [0, 1, 2, 3, 4].map(i => ({
      itemName: 'Deck brush', box: 'Locker', quantity: 1,
      date: `2026-11-12T09:0${i}:00Z`, actorUsername: 'John Smith',
    }));
    render(<StockItemRow item={{ id: 'stock-1', name: 'Deck brush', box: 'Locker', quantity: 5, minQuantity: 3 }}
      onUpdateQuantity={vi.fn()} onUpdateQuantityDirect={vi.fn()} onDelete={vi.fn()} onEditItem={vi.fn()} canDelete allBoxNames={['Locker']}
      usageHistory={usageHistory} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage Deck brush' }));
    expect(screen.getAllByText('John Smith')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Show all quantity changes (2 more)' }));
    expect(screen.getAllByText('John Smith')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer quantity changes' }));
    expect(screen.getAllByText('John Smith')).toHaveLength(3);
  });

  it('only exposes deletion for crew with existing deletion permission', async () => {
    const { remove } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Item' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('stock-1'));
    cleanup();
    const crew = setup(false);
    expect(screen.queryByRole('button', { name: 'Delete Item' })).not.toBeInTheDocument();
    expect(crew.remove).not.toHaveBeenCalled();
  });

  it('requires a box from the newly selected locker before saving the move', async () => {
    const { edit } = setupLocations();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Item locker' }), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'Locker B' }));
    expect(screen.getByRole('combobox', { name: 'Choose a box in this locker' })).toHaveTextContent('Choose a box in this locker');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByText('Not saved')).toBeInTheDocument());
    expect(edit).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('combobox', { name: 'Choose a box in this locker' }));
    fireEvent.click(await screen.findByRole('option', { name: 'B1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(edit).toHaveBeenCalledWith('stock-1', { name: 'Deck brush', box: 'B1' }));
  });

  it('creates and selects a box without leaving the item editor', async () => {
    const { createBox } = setupLocations();
    fireEvent.click(screen.getByRole('button', { name: 'Create box' }));
    fireEvent.change(screen.getByLabelText('New box name'), { target: { value: 'A2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Box' }));
    await waitFor(() => expect(createBox).toHaveBeenCalledWith('A2', 'store-1', 'locker-a'));
    expect(screen.getByRole('combobox', { name: 'Choose a box in this locker' })).toHaveTextContent('A2');
  });
});