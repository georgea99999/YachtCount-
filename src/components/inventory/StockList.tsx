import StoreManagement from './StoreManagement';
import BoxPicker from './BoxPicker';
import { InventoryBox, InventoryStore } from '@/lib/inventoryStores';
import { StockEdit, stockMatchesSearch, stockProductLabel } from '@/lib/stockProduct';
import { isLowStock } from '@/lib/lowStock';
import { useState, useMemo } from 'react';
import { ArrowUpDown, Download, FileSpreadsheet, Package, Layers, BellRing, AlertTriangle, ClipboardCheck, Upload } from 'lucide-react';
import StockTakeMode from './StockTakeMode';
import { StockItem, DeckOrderItem, UsageEntry } from '@/types/inventory';
import { InventoryImportItem } from '@/lib/inventoryImport';
import { InventorySort, sortInventoryItems, sortBoxNames } from '@/lib/inventorySort';
import ImportInventoryDialog from './ImportInventoryDialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Card, CardContent } from '@/components/ui/card';
import StockItemRow from './StockItem';
import SendToDeckOrderDialog from './SendToDeckOrderDialog';

interface StockListProps {
  items: StockItem[];
  allVesselItems?: StockItem[];
  hierarchy?: { stores: InventoryStore[]; boxes: InventoryBox[]; saveStore: (name:string,id?:string,order?:number)=>Promise<boolean>; assignBox:(name:string,store:string)=>Promise<boolean> };
  selectedStore?: string;
  onStoreChange?: (value:string)=>void;
  canManageStores?: boolean;
  allItems: StockItem[];
  searchTerm: string;
  selectedBox: string;
  onBoxChange: (value: string) => void;
  onUpdateQuantity: (id: string, change: number) => void;
  onUpdateQuantityDirect: (id: string, value: number) => void;
  onDelete: (id: string) => void;
  canDelete?: boolean;
  onEditItem?: (id: string, updates: StockEdit) => void;
  totalItems: number;
  totalQuantity: number;
  onSendToDeckOrder?: (item: Omit<DeckOrderItem, 'id'>) => void;
  usageHistory?: UsageEntry[];
  onImportItems: (items: InventoryImportItem[]) => Promise<boolean>;
}

type SortOption = InventorySort;

const StockList = ({
  items,
  allItems,
  allVesselItems = allItems, hierarchy, selectedStore = '', onStoreChange, canManageStores = false,
  searchTerm,
  selectedBox,
  onBoxChange,
  onUpdateQuantity,
  onUpdateQuantityDirect,
  onDelete,
  canDelete = false,
  onEditItem,
  totalItems,
  totalQuantity,
  onSendToDeckOrder,
  usageHistory = [],
  onImportItems,
}: StockListProps) => {
  const [manageStoresOpen,setManageStoresOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [stockTakeOpen, setStockTakeOpen] = useState(false);
  const [selectedItemForOrder, setSelectedItemForOrder] = useState<StockItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('default');
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const handleExportPDF = () => {
    if (items.length === 0) {
      alert('No items to export');
      return;
    }

    const currentDate = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Group items by box for the PDF
    const groupedForPDF = items.reduce((acc, item) => {
      if (!acc[item.box]) {
        acc[item.box] = [];
      }
      acc[item.box].push(item);
      return acc;
    }, {} as Record<string, StockItem[]>);

    // Sort boxes alphabetically
    const sortedBoxes = Object.keys(groupedForPDF).sort((a, b) => a.localeCompare(b));

    const tableRows = sortedBoxes.map(box => 
      sortInventoryItems(groupedForPDF[box]).map(item => 
        '<tr><td>' + stockProductLabel(item).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c)) + '</td><td>' + (hierarchy?.stores.find(s=>s.id===hierarchy.boxes.find(b=>b.name===item.box)?.store_id)?.name ?? 'Unassigned').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c)) + '</td><td>' + item.box.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c)) + '</td><td>' + item.quantity + '</td></tr>'
      ).join('')
    ).join('');

    const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Stock Take - ${currentDate}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; padding-top: 70px; }
          h1 { color: #1a365d; margin-bottom: 5px; }
          .date { color: #666; margin-bottom: 30px; }
          table { width: 100%; border-collapse: collapse; margin-top: 0; }
          th { background-color: #5f8b9a; color: white; padding: 12px 8px; text-align: left; }
          td { padding: 10px 8px; border-bottom: 1px solid #ddd; }
          tr:nth-child(even) { background-color: #f9f9f9; }
          .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
          .floating-nav {
            position: fixed; top: 0; left: 0; right: 0; z-index: 1000;
            background: #1a365d; color: white; padding: 12px 24px;
            display: flex; justify-content: space-between; align-items: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
          }
          .floating-nav span { font-weight: bold; font-size: 16px; }
          .floating-nav .btn-group { display: flex; gap: 10px; }
          .floating-nav button {
            padding: 8px 20px; border: none; border-radius: 6px;
            font-size: 14px; font-weight: 600; cursor: pointer;
          }
          .btn-print { background: #5f8b9a; color: white; }
          .btn-print:hover { background: #4a7585; }
          .btn-close { background: #e2e8f0; color: #1a365d; }
          .btn-close:hover { background: #cbd5e0; }
          @media print { .floating-nav { display: none; } body { padding-top: 40px; } }
        </style>
      </head>
      <body>
        <div class="floating-nav">
          <span>Stock Take - ${currentDate}</span>
          <div class="btn-group">
            <button class="btn-print" onclick="window.print()">Print / Save PDF</button>
            <button class="btn-close" onclick="window.close()">Close</button>
          </div>
        </div>
        <h1>YachtCount - Stock Take</h1>
        <p class="date">Generated: ${currentDate}</p>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Store / Section</th>
              <th>Box</th>
              <th>Quantity</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
        <div class="footer">
          <p>Total Items: ${items.length} | Total Quantity: ${totalQty}</p>
          <p>Professional Inventory Systems for Maritime Excellence.</p>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  const handleSelectForOrder = (id: string) => {
    const item = allItems.find(i => i.id === id);
    if (item) {
      setSelectedItemForOrder(item);
      setDialogOpen(true);
    }
  };

  const handleConfirmSendToOrder = (orderItem: Omit<DeckOrderItem, 'id'>) => {
    onSendToDeckOrder?.(orderItem);
    setSelectedItemForOrder(null);
  };

  // Out-of-stock filter spans all boxes but still respects search
  const visibleItems = (outOfStockOnly || lowStockOnly)
    ? allItems.filter(i => {
        if (outOfStockOnly ? i.quantity > 0 : !isLowStock(i)) return false;
        return stockMatchesSearch(i, searchTerm);
      })
    : items;

  // Sort items based on selected option
  const sortedItems = sortInventoryItems(visibleItems, sortOption);

  // Group items by box
  const groupedItems = sortedItems.reduce((acc, item) => {
    if (!acc[item.box]) {
      acc[item.box] = [];
    }
    acc[item.box].push(item);
    return acc;
  }, {} as Record<string, StockItem[]>);

  // Box names in the order they appear in the data (used for manual drag reorder)
  const boxNamesInDataOrder = useMemo(() => {
    const order: string[] = [];
    const scopedBoxes = hierarchy?.boxes.filter(b => !selectedStore || (selectedStore === 'unassigned' ? !b.store_id : b.store_id === selectedStore)).map(b=>b.name) ?? [];
    scopedBoxes.forEach(name=>order.push(name));
    allItems.forEach(item => {
      if (!order.includes(item.box)) {
        order.push(item.box);
      }
    });
    return order;
  }, [allItems, hierarchy?.boxes, selectedStore]);

  // Box chips and the item edit dropdown list alphabetically
  const allBoxNames = useMemo(() => sortBoxNames(boxNamesInDataOrder), [boxNamesInDataOrder]);

  // Box sections list alphabetically
  const sortedBoxEntries = useMemo(() => {
    const byBox = new Map(Object.entries(groupedItems));
    return sortBoxNames(boxNamesInDataOrder)
      .filter(box => byBox.has(box))
      .flatMap(box => { const entries=byBox.get(box); return entries ? [[box,entries] as [string,StockItem[]]] : []; });
  }, [groupedItems, boxNamesInDataOrder]);

  const outOfStock = allItems.filter(i => i.quantity <= 0).length;
  const lowStock = allItems.filter(isLowStock).length;
  const stats = [
    { label: 'Items', value: totalItems, icon: Package },
    { label: 'Units', value: totalQuantity, icon: Layers },
    { label: 'Min stock alert', value: lowStock, icon: BellRing, warn: lowStock > 0 },
    { label: 'Out of stock', value: outOfStock, icon: AlertTriangle, alert: outOfStock > 0 },
  ];
  const activeBox = selectedBox && selectedBox !== 'all' ? selectedBox : '';

  return (
    <div className="flex flex-col h-full w-full">
      {/* Page title */}
      <div className="px-4 pt-5 pb-1 hidden md:flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Inventory</p>
          <h1 className="text-2xl font-bold text-foreground">Stock Take</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      {hierarchy && <div className="px-4 pt-3 flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[180px]"><Select value={selectedStore || 'all'} onValueChange={v => onStoreChange?.(v === 'all' ? '' : v)}><SelectTrigger aria-label="Inventory store"><SelectValue placeholder="All stores" /></SelectTrigger><SelectContent><SelectItem value="all">All stores</SelectItem>{hierarchy.stores.map(store=><SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}<SelectItem value="unassigned">Unassigned</SelectItem></SelectContent></Select></div>
        {canManageStores && <Button variant="outline" size="sm" onClick={()=>setManageStoresOpen(true)}>Manage stores</Button>}
      </div>}
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 pb-2">
        {stats.map(({ label, value, icon: Icon, alert, warn }) => {
          const isOos = label === 'Out of stock';
          const isLow = label === 'Min stock alert';
          const clickable = isOos || isLow;
          const active = (isOos && outOfStockOnly) || (isLow && lowStockOnly);
          const toggle = () => {
            if (isOos) { setLowStockOnly(false); setOutOfStockOnly(v => !v); }
            if (isLow) { setOutOfStockOnly(false); setLowStockOnly(v => !v); }
          };
          const bar = alert ? 'bg-destructive' : warn ? 'bg-warning' : isLow ? 'bg-warning/50' : 'bg-accent';
          return (
          <Card
            key={label}
            role={clickable ? 'button' : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-pressed={clickable ? active : undefined}
            title={isOos ? (active ? 'Show all items' : 'Show only out of stock items') : isLow ? (active ? 'Show all items' : 'Show items at or below their minimum stock') : undefined}
            onClick={clickable ? toggle : undefined}
            onKeyDown={clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } } : undefined}
            className={`relative overflow-hidden border-border shadow-sm ${clickable ? 'cursor-pointer transition-shadow hover:shadow-md' : ''} ${active ? (isLow ? 'ring-2 ring-warning' : 'ring-2 ring-destructive') : ''}`}
          >
            <div className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
            <CardContent className="p-4 pl-5 flex items-center justify-between gap-2">
              <div>
                <p className={`text-2xl font-bold leading-none ${alert ? 'text-destructive' : warn ? 'text-warning' : 'text-foreground'}`}>{value}</p>
                <p className="mt-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
              </div>
              <div className={`rounded-full p-2 ${alert ? 'bg-destructive/10 text-destructive' : isLow ? 'bg-warning/15 text-warning' : 'bg-secondary text-primary dark:text-primary-foreground'}`}>
                <Icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>

      {/* Box chips */}
      {allBoxNames.length > 12 ? <div className="px-4 py-2"><BoxPicker label="Select box" value={activeBox || 'All boxes'} options={['All boxes',...allBoxNames]} onChange={v=>{setOutOfStockOnly(false);setLowStockOnly(false);onBoxChange(v==='All boxes'?'all':v);}} /></div> : allBoxNames.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
          {['', ...allBoxNames].map(box => {
            const isActive = !outOfStockOnly && !lowStockOnly && activeBox === box;
            const count = box ? allItems.filter(i => i.box === box).length : allItems.length;
            return (
              <button
                key={box || 'all'}
                type="button"
                onClick={() => { setOutOfStockOnly(false); setLowStockOnly(false); onBoxChange(box || 'all'); }}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${isActive ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}
              >
                {box || 'All boxes'}
              </button>
            );
          })}
        </div>
      )}

      {outOfStockOnly && (
        <div className="mx-4 mb-1 flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          <span className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" />Showing out of stock items across all boxes</span>
          <button type="button" onClick={() => setOutOfStockOnly(false)} className="underline">Clear filter</button>
        </div>
      )}

      {lowStockOnly && (
        <div className="mx-4 mb-1 flex items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-medium text-warning">
          <span className="flex items-center gap-1.5"><BellRing className="h-3.5 w-3.5" />Showing items at or below their minimum stock</span>
          <button type="button" onClick={() => setLowStockOnly(false)} className="underline">Clear filter</button>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2 px-4 py-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1">
              <ArrowUpDown className="h-4 w-4" />
              Sort
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="bg-popover">
            <DropdownMenuItem onClick={() => setSortOption('default')}>
              Default (A-Z)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSortOption('name-asc')}>
              Name (A-Z)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSortOption('name-desc')}>
              Name (Z-A)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSortOption('qty-asc')}>
              Quantity (Low to High)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSortOption('qty-desc')}>
              Quantity (High to Low)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex-1" />
        <Button size="sm" className="gap-1" onClick={() => setStockTakeOpen(true)} title="Start a guided stock take">
          <ClipboardCheck className="h-4 w-4" /><span>Start Count</span>
        </Button>
        <div className="inline-flex h-9 items-center overflow-hidden rounded-md border border-input bg-background shadow-sm">
          <button type="button" className="flex h-full items-center gap-1 px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground" onClick={() => setImportOpen(true)} title="Import from CSV" aria-label="Import from CSV">
            <Upload className="h-4 w-4" /><span className="hidden sm:inline">Import</span>
          </button>
          <div className="h-5 w-px bg-border" />
          <button type="button" className="flex h-full items-center gap-1 px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground" onClick={handleExportPDF} title="Export as PDF" aria-label="Export as PDF">
            <Download className="h-4 w-4" /><span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      <div className="mx-4 mb-4 flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Items List */}
      <div className="flex-1 overflow-auto bg-card">
          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 rounded-full bg-secondary p-4 text-primary dark:text-primary-foreground">
                <Package className="h-8 w-8" />
              </div>
              <p className="text-base font-semibold text-foreground">
                {outOfStockOnly ? 'Nothing is out of stock' : lowStockOnly ? 'No minimum stock alerts' : searchTerm || activeBox ? 'No matching items' : 'Your inventory is empty'}
              </p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {outOfStockOnly ? 'Every item has at least one unit on board.' : lowStockOnly ? 'Set a minimum for a product in its drop-down to get alerts.' : searchTerm || activeBox ? 'Try a different search or box.' : 'Add your first item with the + button, or import an existing spreadsheet.'}
              </p>
              {!outOfStockOnly && !lowStockOnly && !searchTerm && !activeBox && (
                <Button size="sm" className="mt-5 gap-1" onClick={() => setImportOpen(true)}>
                  <FileSpreadsheet className="h-4 w-4" /> Import from CSV
                </Button>
              )}
            </div>
          ) : selectedBox && selectedBox !== 'all' ? (
            sortedItems.map(item => (
              <StockItemRow
                key={item.id}
                item={item}
                onUpdateQuantity={onUpdateQuantity}
                onUpdateQuantityDirect={onUpdateQuantityDirect}
                onDelete={onDelete}
                      canDelete={canDelete}
                onEditItem={onEditItem}
                onSelect={handleSelectForOrder}
                usageHistory={usageHistory}
                stores={hierarchy?.stores} storeBoxes={hierarchy?.boxes}
                allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
              />
            ))
          ) : searchTerm ? (
            sortedItems.map(item => (
              <StockItemRow
                key={item.id}
                item={item}
                onUpdateQuantity={onUpdateQuantity}
                onUpdateQuantityDirect={onUpdateQuantityDirect}
                onDelete={onDelete}
                canDelete={canDelete}
                onEditItem={onEditItem}
                onSelect={handleSelectForOrder}
                usageHistory={usageHistory}
                stores={hierarchy?.stores} storeBoxes={hierarchy?.boxes}
                allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
                showBox
              />
            ))
          ) : (
            sortedBoxEntries.map(([box, boxItems]) => (
              <div key={box} className="mt-4 first:mt-0">
                <div className="sticky top-0 z-10 flex items-center gap-2 border-y border-border bg-secondary px-3 py-2.5">
                  <span aria-hidden="true" className="h-4 w-1 shrink-0 rounded-full bg-accent" />
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-foreground">{!selectedStore && hierarchy ? `${hierarchy.stores.find(s=>s.id===hierarchy.boxes.find(b=>b.name===box)?.store_id)?.name ?? 'Unassigned'} · ${box}` : box}</span>
                </div>
                {boxItems.map(item => (
                  <StockItemRow
                    key={item.id}
                    item={item}
                    onUpdateQuantity={onUpdateQuantity}
                    onUpdateQuantityDirect={onUpdateQuantityDirect}
                    onDelete={onDelete}
                      canDelete={canDelete}
                    onEditItem={onEditItem}
                    onSelect={handleSelectForOrder}
                    usageHistory={usageHistory}
                stores={hierarchy?.stores} storeBoxes={hierarchy?.boxes}
                    allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
                  />
                ))}
              </div>
            ))
          )}

      </div>
      </div>

      {hierarchy && <StoreManagement open={manageStoresOpen} onOpenChange={setManageStoresOpen} stores={hierarchy.stores} boxes={hierarchy.boxes} saveStore={hierarchy.saveStore} assignBox={hierarchy.assignBox} />}
      {importOpen && <ImportInventoryDialog open={importOpen} onOpenChange={setImportOpen} onImport={onImportItems} />}
      <StockTakeMode open={stockTakeOpen} onOpenChange={setStockTakeOpen} items={allVesselItems} stores={hierarchy?.stores} storeBoxes={hierarchy?.boxes} selectedStore={selectedStore} onSetQuantity={onUpdateQuantityDirect} />

      {/* Send to Deck Order Dialog */}
      <SendToDeckOrderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        item={selectedItemForOrder}
        onConfirm={handleConfirmSendToOrder}
      />
    </div>
  );
};

export default StockList;
