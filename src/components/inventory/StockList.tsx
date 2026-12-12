import StoreManagement, { LocationHierarchy } from './StoreManagement';
import BoxPicker from './BoxPicker';
import { InventoryBox, InventoryStore } from '@/lib/inventoryStores';
import { StockEdit, stockMatchesSearch, stockProductLabel } from '@/lib/stockProduct';
import { isLowStock } from '@/lib/lowStock';
import { buildInventoryReportHtml } from '@/lib/inventoryReport';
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Card, CardContent } from '@/components/ui/card';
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
        <div className="flex-1 min-w-[180px]"><Select value={selectedStore} onValueChange={v => onStoreChange?.(v)}><SelectTrigger aria-label="Inventory store"><SelectValue placeholder="Choose store" /></SelectTrigger><SelectContent>{hierarchy.stores.map(store=><SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent></Select></div>
        {canManageStores && <Button variant="outline" size="sm" onClick={()=>setManageStoresOpen(true)}>Manage locations</Button>}
      </div>}
      {hierarchy && hierarchy.lockers.some(l=>l.store_id===selectedStore) && <div className="px-4 pt-2"><Select value={selectedLocker||'all-lockers'} onValueChange={v=>onLockerChange?.(v==='all-lockers'?'':v)}><SelectTrigger aria-label="Inventory locker"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent><SelectItem value="all-lockers">All lockers</SelectItem>{hierarchy.lockers.filter(l=>l.store_id===selectedStore).map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div>}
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
            sortedBoxEntries.sort(([a],[b])=>{const an=hierarchy?.lockers.find(l=>l.id===hierarchy.boxes.find(x=>x.name===a)?.locker_id)?.name??'';const bn=hierarchy?.lockers.find(l=>l.id===hierarchy.boxes.find(x=>x.name===b)?.locker_id)?.name??'';return an.localeCompare(bn,'en',{numeric:true})||a.localeCompare(b,'en',{numeric:true});}).map(([box, boxItems],index,entries) => (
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
