import StoreManagement, { LocationHierarchy } from './StoreManagement';
import BoxPicker from './BoxPicker';
import { InventoryBox, InventoryStore, orderedBoxNames } from '@/lib/inventoryStores';
import { StockEdit, stockMatchesSearch, stockProductLabel } from '@/lib/stockProduct';
import { isLowStock } from '@/lib/lowStock';
import { buildInventoryReportHtml } from '@/lib/inventoryReport';
import { useState, useMemo } from 'react';
import { ArrowUpDown, Download, FileSpreadsheet, Package, Layers, BellRing, AlertTriangle, ClipboardCheck, Upload, Settings2 } from 'lucide-react';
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import StockItemRow from './StockItem';
import SendToDeckOrderDialog from './SendToDeckOrderDialog';

interface StockListProps {
  items: StockItem[];
  allVesselItems?: StockItem[];
  hierarchy?: LocationHierarchy;
  selectedLocker?: string;
  onLockerChange?: (value:string)=>void;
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
  vesselName?: string;
}

type SortOption = InventorySort;

const StockList = ({
  items,
  allItems,
  allVesselItems = allItems, hierarchy, selectedStore = '', selectedLocker = '', onLockerChange, onStoreChange, canManageStores = false,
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
  onImportItems, vesselName = "",
}: StockListProps) => {
  const [manageStoresOpen,setManageStoresOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [stockTakeOpen, setStockTakeOpen] = useState(false);
  const [selectedItemForOrder, setSelectedItemForOrder] = useState<StockItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('default');
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  // Keep active editors under their original parent until they explicitly close.
  const [editingItems, setEditingItems] = useState<Record<string, StockItem>>({});
  const handleEditingChange = (item: StockItem, open: boolean) => {
    setEditingItems(current => {
      if (open) return { ...current, [item.id]: current[item.id] ?? item };
      const next = { ...current };
      delete next[item.id];
      return next;
    });
  };

  const handleExportPDF = () => {
    if (items.length === 0) {
      alert('No items to export');
      return;
    }

    const storeName = hierarchy?.stores.find(s => s.id === selectedStore)?.name ?? '';
    const htmlContent = buildInventoryReportHtml(visibleItems, storeName, vesselName, new Date(), hierarchy?.lockers, hierarchy?.boxes);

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

  const lockerBoxNames=new Set(hierarchy?.boxes.filter(b=>b.store_id===selectedStore&&(!selectedLocker||b.locker_id===selectedLocker)).map(b=>b.name));
  const lockerItems=hierarchy?allItems.filter(i=>lockerBoxNames.has(i.box)):allItems;
  // Out-of-stock filter spans all boxes but still respects search
  const filteredItems = (outOfStockOnly || lowStockOnly)
    ? lockerItems.filter(i => {
        if (outOfStockOnly ? i.quantity > 0 : !isLowStock(i)) return false;
        return stockMatchesSearch(i, searchTerm);
      })
    : searchTerm.trim() ? items // product search spans every store
    : items.filter(i=>!hierarchy||lockerBoxNames.has(i.box));
  const visibleItems = [...filteredItems];
  Object.keys(editingItems).forEach(id => {
    const current = allVesselItems.find(item => item.id === id);
    if (current && !visibleItems.some(item => item.id === id)) visibleItems.push(current);
  });

  // Sort items based on selected option
  const sortedItems = sortInventoryItems(visibleItems, sortOption);

  // Group items by box
  const groupedItems = sortedItems.reduce((acc, item) => {
    const box = editingItems[item.id]?.box ?? item.box;
    if (!acc[box]) {
      acc[box] = [];
    }
    acc[box].push(item);
    return acc;
  }, {} as Record<string, StockItem[]>);

  // Collect all scoped boxes, including empty boxes, for the picker.
  const boxNamesInDataOrder = useMemo(() => {
    const order: string[] = [];
    const scopedBoxes = hierarchy?.boxes.filter(b => b.store_id===selectedStore&&(!selectedLocker||b.locker_id===selectedLocker)).map(b=>b.name) ?? [];
    scopedBoxes.forEach(name=>order.push(name));
    lockerItems.forEach(item => {
      if (!order.includes(item.box)) {
        order.push(item.box);
      }
    });
    Object.values(editingItems).forEach(item => {
      if (!order.includes(item.box)) order.push(item.box);
    });
    return order;
  }, [allItems, hierarchy?.boxes, selectedStore, selectedLocker, editingItems]);

  // Box chips and the item edit dropdown list alphabetically
  const allBoxNames = useMemo(() => orderedBoxNames(boxNamesInDataOrder, hierarchy?.boxes ?? [], hierarchy?.lockers ?? []), [boxNamesInDataOrder, hierarchy?.boxes, hierarchy?.lockers]);

  // Box sections list alphabetically
  const sortedBoxEntries = useMemo(() => {
    const byBox = new Map(Object.entries(groupedItems));
    return orderedBoxNames(boxNamesInDataOrder, hierarchy?.boxes ?? [], hierarchy?.lockers ?? [])
      .filter(box => byBox.has(box))
      .flatMap(box => { const entries=byBox.get(box); return entries ? [[box,entries] as [string,StockItem[]]] : []; });
  }, [groupedItems, boxNamesInDataOrder, hierarchy?.boxes, hierarchy?.lockers]);

  const outOfStock = allItems.filter(i => i.quantity <= 0).length;
  const lowStock = allItems.filter(isLowStock).length;
  const stats = [
    { label: 'Items', value: totalItems, icon: Package },
    { label: 'Units', value: totalQuantity, icon: Layers },
    { label: 'Min stock alert', value: lowStock, icon: BellRing, warn: lowStock > 0 },
    { label: 'Out of stock', value: outOfStock, icon: AlertTriangle, alert: true },
  ];
  const activeBox = selectedBox && selectedBox !== 'all' ? selectedBox : '';

  return (
    <div className="flex flex-col h-full w-full">
      {/* Page title */}
      <div className="px-4 pt-3 pb-1 hidden md:flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Stock Take</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      <section aria-label="Stock Take controls" className="stock-control-panel mx-4 mb-3 mt-2 shrink-0 overflow-hidden rounded-xl border border-border bg-card">
      {hierarchy && <div className="flex items-end gap-2 px-2.5 pt-2.5 sm:px-3">
        <div className="min-w-0 flex-1"><span aria-hidden="true" className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Store</span><Select value={selectedStore} onValueChange={v => onStoreChange?.(v)}><SelectTrigger aria-label="Inventory store" className="h-9 bg-background/70 shadow-none [&>span]:truncate"><SelectValue placeholder="Choose store" /></SelectTrigger><SelectContent>{hierarchy.stores.map(store=><SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent></Select></div>
        {hierarchy.lockers.some(l=>l.store_id===selectedStore) && <div className="min-w-0 flex-1"><span aria-hidden="true" className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Locker</span><Select value={selectedLocker||'all-lockers'} onValueChange={v=>onLockerChange?.(v==='all-lockers'?'':v)}><SelectTrigger aria-label="Inventory locker" className="h-9 bg-background/70 shadow-none [&>span]:truncate"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent><SelectItem value="all-lockers">All lockers</SelectItem>{hierarchy.lockers.filter(l=>l.store_id===selectedStore).map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div>}
        {canManageStores && <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 bg-background/70 shadow-none" aria-label="Manage locations" title="Manage locations" onClick={()=>setManageStoresOpen(true)}><Settings2 className="h-4 w-4" /></Button>}
      </div>}
      {/* Compact telemetry cards retain the existing alert filters. */}
      <div className="grid grid-cols-4 gap-1.5 p-2.5 sm:gap-2 sm:p-3">
        {stats.map(({ label, value, icon: Icon, alert, warn }) => {
          const isOos = label === 'Out of stock';
          const isLow = label === 'Min stock alert';
          const active = (isOos && outOfStockOnly) || (isLow && lowStockOnly);
          const tone = alert ? 'text-destructive' : warn || isLow ? 'text-warning' : 'text-foreground';
          const iconTone = alert ? 'bg-destructive/10 text-destructive' : isLow ? 'bg-warning/10 text-warning' : 'bg-accent/10 text-accent';
          const content = <><span className="flex w-full items-center justify-between gap-1"><span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md sm:h-7 sm:w-7 ${iconTone}`}><Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" /></span><span className="truncate text-base font-bold leading-none tracking-tight tabular-nums sm:text-xl">{value}</span></span><span className={`mt-1.5 block text-[9px] font-medium leading-tight sm:text-xs ${isLow || isOos ? '' : 'text-muted-foreground'}`}>{isLow ? 'Min stock' : label}</span></>;
          const className = `min-w-0 rounded-lg border px-2 py-2 text-left sm:px-3 ${tone} ${active ? (isLow ? 'border-warning/60 bg-warning/10 ring-2 ring-warning/15' : 'border-destructive/60 bg-destructive/10 ring-2 ring-destructive/15') : isOos ? 'border-destructive/20 bg-destructive/5' : isLow ? 'border-warning/20 bg-warning/5' : 'border-border/80 bg-background/60'}`;
          return isOos || isLow ? <button key={label} type="button" aria-label={`${label}: ${value}`} aria-pressed={active} title={active ? 'Show all items' : isOos ? 'Show only out of stock items' : 'Show items at or below their minimum stock'} className={`${className} transition-colors hover:border-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none`} onClick={() => {
            if (isOos) { setLowStockOnly(false); setOutOfStockOnly(v => !v); }
            if (isLow) { setOutOfStockOnly(false); setLowStockOnly(v => !v); }
          }}>{content}</button> : <div key={label} className={className}>{content}</div>;
        })}
      </div>

      {outOfStockOnly && (
        <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          <span className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" />Showing out of stock items across all boxes</span>
          <button type="button" onClick={() => setOutOfStockOnly(false)} className="underline">Clear filter</button>
        </div>
      )}

      {lowStockOnly && (
        <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-medium text-warning">
          <span className="flex items-center gap-1.5"><BellRing className="h-3.5 w-3.5" />Showing items at or below their minimum stock</span>
          <button type="button" onClick={() => setLowStockOnly(false)} className="underline">Clear filter</button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/30 px-2.5 py-2 sm:px-3">
        {allBoxNames.length > 0 && <div className="w-full min-w-0 md:w-auto md:flex-1"><BoxPicker label="Select box" value={activeBox || 'All boxes'} options={['All boxes',...allBoxNames]} onChange={v=>{setOutOfStockOnly(false);setLowStockOnly(false);onBoxChange(v==='All boxes'?'all':v);}} /></div>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1 px-2 text-xs sm:px-3 sm:text-sm">
              <ArrowUpDown className="h-4 w-4" />
              Sort
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="bg-popover">
            <DropdownMenuRadioGroup value={sortOption} onValueChange={value => setSortOption(value as SortOption)}>
            <DropdownMenuRadioItem value="default">
              Default (A-Z)
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="name-asc">
              Name (A-Z)
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="name-desc">
              Name (Z-A)
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="qty-asc">
              Quantity (Low to High)
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="qty-desc">
              Quantity (High to Low)
            </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex-1 md:hidden" />
        <Button size="sm" className="gap-1 px-2 text-xs sm:px-3 sm:text-sm" onClick={() => setStockTakeOpen(true)} title="Start a guided stock take">
          <ClipboardCheck className="h-4 w-4" /><span>Start Count</span>
        </Button>
        <div className="inline-flex h-9 items-center overflow-hidden rounded-md border border-input bg-background shadow-sm">
          <button type="button" className="flex h-full items-center gap-1 px-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground sm:px-3" onClick={() => setImportOpen(true)} title="Import from CSV" aria-label="Import from CSV">
            <Upload className="h-4 w-4" /><span className="hidden sm:inline">Import</span>
          </button>
          <div className="h-5 w-px bg-border" />
          <button type="button" className="flex h-full items-center gap-1 px-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground sm:px-3" onClick={handleExportPDF} title="Export as PDF" aria-label="Export as PDF">
            <Download className="h-4 w-4" /><span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>
      </section>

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
                onEditingChange={handleEditingChange}
                onSelect={handleSelectForOrder}
                usageHistory={usageHistory}
                stores={hierarchy?.stores} lockers={hierarchy?.lockers} storeBoxes={hierarchy?.boxes}
                onCreateBox={canManageStores ? hierarchy?.createBox : undefined}
                allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
              />
            ))
          ) : searchTerm || sortOption !== 'default' ? (
            sortedItems.map(item => (
              <StockItemRow
                key={item.id}
                item={item}
                onUpdateQuantity={onUpdateQuantity}
                onUpdateQuantityDirect={onUpdateQuantityDirect}
                onDelete={onDelete}
                canDelete={canDelete}
                onEditItem={onEditItem}
                onEditingChange={handleEditingChange}
                onSelect={handleSelectForOrder}
                usageHistory={usageHistory}
                stores={hierarchy?.stores} lockers={hierarchy?.lockers} storeBoxes={hierarchy?.boxes}
                onCreateBox={canManageStores ? hierarchy?.createBox : undefined}
                allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
                showBox
              />
            ))
          ) : (
            sortedBoxEntries.map(([box, boxItems],index,entries) => (
              <div key={box} className="mt-4 first:mt-0">
                {hierarchy && (index===0||hierarchy.boxes.find(b=>b.name===entries[index-1][0])?.locker_id!==hierarchy.boxes.find(b=>b.name===box)?.locker_id) && <h2 className="border-b border-border px-3 py-3 font-semibold text-primary">{hierarchy.lockers.find(l=>l.id===hierarchy.boxes.find(b=>b.name===box)?.locker_id)?.name}</h2>}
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
                    onEditingChange={handleEditingChange}
                    onSelect={handleSelectForOrder}
                    usageHistory={usageHistory}
                stores={hierarchy?.stores} lockers={hierarchy?.lockers} storeBoxes={hierarchy?.boxes}
                    onCreateBox={canManageStores ? hierarchy?.createBox : undefined}
                    allBoxNames={Array.from(new Set([...allVesselItems.map(i=>i.box), ...(hierarchy?.boxes.map(b=>b.name) ?? [])]))}
                  />
                ))}
              </div>
            ))
          )}

      </div>
      </div>

      {hierarchy && <StoreManagement open={manageStoresOpen} onOpenChange={setManageStoresOpen} {...hierarchy} items={allVesselItems} vesselName={vesselName} />}
      {importOpen && <ImportInventoryDialog open={importOpen} onOpenChange={setImportOpen} onImport={onImportItems} />}
      <StockTakeMode open={stockTakeOpen} onOpenChange={setStockTakeOpen} items={allVesselItems} stores={hierarchy?.stores} lockers={hierarchy?.lockers} storeBoxes={hierarchy?.boxes} selectedStore={selectedStore} selectedLocker={selectedLocker} vesselName={vesselName} onSetQuantity={onUpdateQuantityDirect} />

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
