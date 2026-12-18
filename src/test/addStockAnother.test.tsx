import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FloatingAddButton from '@/components/FloatingAddButton';
vi.mock('@/components/inventory/BoxPicker', () => ({ default: ({ value, options, onChange }: any) => <select aria-label="Box / location" value={value} onChange={e => onChange(e.target.value)}><option value="">Choose box</option>{options.map((x: string) => <option key={x}>{x}</option>)}</select> }));
vi.mock('@/components/inventory/BulkAddDialog', () => ({ default: () => null }));
afterEach(cleanup);
function setup(save = vi.fn().mockResolvedValue(true)) {
  render(<FloatingAddButton onAddItem={save} onAddItems={vi.fn()} customBoxes={[]} existingBoxes={['A1']} onAddCustomBox={vi.fn()} canDeleteBoxes={false} onDeleteBox={vi.fn()}
    stores={[{ id: 'store', name: 'Bosun Store', sort_order: 0 }]} selectedStore="store" selectedLocker="locker"
    lockers={[{ id: 'locker', name: 'Locker A', store_id: 'store', sort_order: 0 }]} storeBoxes={[{ name: 'A1', store_id: 'store', locker_id: 'locker' }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add new stock item' }));
  fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Deck brush' } });
  fireEvent.change(screen.getByLabelText('Box / location'), { target: { value: 'A1' } });
  return save;
}
it('saves another item, retaining the full location and resetting details with name focused', async () => {
  const save = setup();
  fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'Acme' } });
  fireEvent.change(screen.getByLabelText('Size / Unit'), { target: { value: 'Large' } });
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '4' } });
  fireEvent.change(screen.getByLabelText('Min stock alert'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add & add another' }));
  await waitFor(() => expect(screen.getByLabelText('Product name')).toHaveFocus());
  expect(save).toHaveBeenCalledWith('Deck brush', 4, 'A1', { brand: 'Acme', size: 'Large', minQuantity: 2 });
  expect(screen.getByLabelText('Product name')).toHaveValue('');
  expect(screen.getByLabelText('Brand')).toHaveValue('');
  expect(screen.getByLabelText('Size / Unit')).toHaveValue('');
  expect(screen.getByLabelText('Quantity')).toHaveValue(1);
  expect(screen.getByLabelText('Min stock alert')).toHaveValue(null);
  expect(screen.getByLabelText('Box / location')).toHaveValue('A1');
  expect(screen.getByLabelText('New item store')).toHaveTextContent('Bosun Store');
  expect(screen.getByLabelText('New item locker')).toHaveTextContent('Locker A');
  fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Wash mitt' } });
  fireEvent.click(screen.getByRole('button', { name: /^Add Item$/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(save).toHaveBeenCalledTimes(2);
});
it.each([false, 'throw'])('retains draft and location when saving fails (%s)', async failure => {
  const save = failure === false ? vi.fn().mockResolvedValue(false) : vi.fn().mockRejectedValue(new Error('offline'));
  setup(save);
  fireEvent.click(screen.getByRole('button', { name: 'Add & add another' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add & add another' })).toBeEnabled());
  expect(screen.getByLabelText('Product name')).toHaveValue('Deck brush');
  expect(screen.getByLabelText('Box / location')).toHaveValue('A1');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
it('blocks duplicate saves while awaiting confirmation', async () => {
  let finish!: (ok: boolean) => void;
  const save = setup(vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; })));
  fireEvent.click(screen.getByRole('button', { name: 'Add & add another' }));
  fireEvent.keyDown(screen.getByLabelText('Product name'), { key: 'Enter', ctrlKey: true });
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Adding…' })).toBeDisabled();
  finish(true);
  await waitFor(() => expect(screen.getByLabelText('Product name')).toHaveFocus());
});
it('supports Ctrl+Enter to add another', async () => {
  const save = setup();
  fireEvent.keyDown(screen.getByLabelText('Product name'), { key: 'Enter', ctrlKey: true });
  await waitFor(() => expect(screen.getByLabelText('Product name')).toHaveValue(''));
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
