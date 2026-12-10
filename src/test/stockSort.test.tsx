import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import StockList from '@/components/inventory/StockList';
import { sortInventoryItems } from '@/lib/inventorySort';
import { StockItem } from '@/types/inventory';

vi.mock('@/components/inventory/StockItem', () => ({
  default: ({ item }: { item: StockItem }) => <div data-testid="stock-row" data-id={item.id} />,
}));
vi.mock('@/components/inventory/StockTakeMode', () => ({ default: () => null }));
vi.mock('@/components/inventory/StoreManagement', () => ({ default: () => null }));
vi.mock('@/components/inventory/SendToDeckOrderDialog', () => ({ default: () => null }));
vi.mock('@/components/inventory/ImportInventoryDialog', () => ({ default: () => null }));

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);

const items: StockItem[] = [
  { id: 'zinc', name: 'Zinc', quantity: 1, box: 'A1' },
  { id: 'brush', name: 'Brush', quantity: 8, box: 'A1' },
  { id: 'anchor', name: 'Anchor', quantity: 3, box: 'B1' },
];

function setup(selectedBox = 'all', searchTerm = '') {
  const visible = items.filter(item => (selectedBox === 'all' || item.box === selectedBox)
    && item.name.toLowerCase().includes(searchTerm.toLowerCase()));
  render(<StockList items={visible} allItems={items} searchTerm={searchTerm} selectedBox={selectedBox}
    onBoxChange={vi.fn()} onUpdateQuantity={vi.fn()} onUpdateQuantityDirect={vi.fn()} onDelete={vi.fn()}
    totalItems={items.length} totalQuantity={12} onImportItems={vi.fn()} />);
}

async function chooseSort(name: string) {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Sort' }), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('menuitemradio', { name }));
}

const rowIds = () => screen.getAllByTestId('stock-row').map(row => row.dataset.id);

describe('Stock Take sort menu', () => {
  it.each([
    ['Name (A-Z)', ['anchor', 'brush', 'zinc']],
    ['Name (Z-A)', ['zinc', 'brush', 'anchor']],
    ['Quantity (Low to High)', ['zinc', 'anchor', 'brush']],
    ['Quantity (High to Low)', ['brush', 'anchor', 'zinc']],
  ])('applies %s across boxes instead of regrouping the sorted products', async (option, expected) => {
    setup();
    await chooseSort(option as string);
    expect(rowIds()).toEqual(expected);
  });

  it('restores alphabetical products within alphabetical boxes with Default', async () => {
    setup();
    await chooseSort('Quantity (Low to High)');
    await chooseSort('Default (A-Z)');
    expect(rowIds()).toEqual(['brush', 'zinc', 'anchor']);
  });

  it('keeps a selected box filter when sorting', async () => {
    setup('A1');
    await chooseSort('Name (Z-A)');
    expect(rowIds()).toEqual(['zinc', 'brush']);
  });

  it('keeps search filtering when sorting', async () => {
    setup('all', 'r');
    await chooseSort('Quantity (High to Low)');
    expect(rowIds()).toEqual(['brush', 'anchor']);
  });
});

describe('inventory quantity sorting', () => {
  it('sorts equal quantities alphabetically without mutating inventory', () => {
    const tied = items.map(item => ({ ...item, quantity: 2 }));
    expect(sortInventoryItems(tied, 'qty-desc').map(item => item.id)).toEqual(['anchor', 'brush', 'zinc']);
    expect(tied.map(item => item.id)).toEqual(['zinc', 'brush', 'anchor']);
  });
});