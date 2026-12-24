import BoxPicker from './BoxPicker';
import { InventoryBox, InventoryStore, InventoryLocker, boxesInLocker } from '@/lib/inventoryStores';
import ProductName from './ProductName';
import { StockEdit } from '@/lib/stockProduct';
import { groupHistoryByMinute } from '@/lib/historyGroups';
import { useRef, useState } from 'react';
import { useEditAutosave, SaveResult } from '@/hooks/useEditAutosave';
import EditSaveStatus from '@/components/EditSaveStatus';
import { Minus, Plus, Trash2, NotebookPen, MoreHorizontal, X, ChevronDown, ChevronUp } from 'lucide-react';
import { StockItem as StockItemType, UsageEntry } from '@/types/inventory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { isLowStock } from '@/lib/lowStock';
import { toast } from 'sonner';
import MobileSwipeActions from './MobileSwipeActions';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

interface StockItemProps {
  item: StockItemType;
  onUpdateQuantity: (id: string, change: number) => void;
  onUpdateQuantityDirect: (id: string, value: number) => void;
  onDelete: (id: string) => void;
  canDelete?: boolean;
  onEditItem?: (id: string, updates: StockEdit) => SaveResult;
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  usageHistory?: UsageEntry[];
  allBoxNames?: string[];
  stores?: InventoryStore[];
  lockers?: InventoryLocker[];
  storeBoxes?: InventoryBox[];
  onCreateBox?: (name: string, storeId: string, lockerId?: string) => Promise<boolean>;
  showBox?: boolean;
  onEditingChange?: (item: StockItemType, open: boolean) => void;
}

const StockItemRow = ({ 
  item, 
  onUpdateQuantity, 
  onUpdateQuantityDirect, 
  onDelete,
  canDelete = false,
  onEditItem,
  isSelected,
  onSelect,
  usageHistory = [],
  allBoxNames = [], stores=[], lockers=[], storeBoxes=[], onCreateBox,
  showBox = false,
  onEditingChange,
}: StockItemProps) => {
  const [editStore,setEditStore] = useState(storeBoxes.find(b=>b.name===item.box)?.store_id || '');
  const [editLocker,setEditLocker]=useState(storeBoxes.find(b=>b.name===item.box)?.locker_id??'');
  const [createBoxOpen, setCreateBoxOpen] = useState(false);
  const [newBoxName, setNewBoxName] = useState('');
  const [creatingBox, setCreatingBox] = useState(false);
  const chooseStore = (value:string) => { setEditStore(value); setEditLocker(''); setEditBox(''); };
  const chooseLocker = (value:string) => { setEditLocker(value); setEditBox(''); };
  const editBoxOptions = storeBoxes.length ? boxesInLocker(storeBoxes,editStore,editLocker) : allBoxNames;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(item.name);
  const savedName = useRef(item.name);
  const [editBrand, setEditBrand] = useState(item.brand ?? '');
  const [editSize, setEditSize] = useState(item.size ?? '');
  const [editBox, setEditBox] = useState(item.box);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsMin, setDetailsMin] = useState('');
  const [closing, setClosing] = useState(false);
  const [minOverride, setMinOverride] = useState<number | undefined | null>(null);
  const minQuantity = minOverride === null ? item.minQuantity : minOverride;
  const [minDraft, setMinDraft] = useState<string | null>(null);
  const low = isLowStock({ quantity: item.quantity, minQuantity });
  const saveMin = async () => {
    if (minDraft === null) return;
    const trimmed = minDraft.trim();
    const value = trimmed === '' ? undefined : Math.max(0, parseInt(trimmed) || 0);
    if (value === minQuantity) { setMinDraft(null); return; }
    const { error } = await supabase.from('stock_items').update({ min_quantity: value ?? null }).eq('id', item.id);
    if (error) { setMinDraft(null); toast.error('Could not save minimum stock'); return; }
    setMinOverride(value);
    setMinDraft(null);
  };

  // Get usage history for this specific item
  const itemHistory = groupHistoryByMinute(usageHistory.filter(
    entry => entry.itemName === item.name && entry.box === item.box
  ));

  const handleStartEdit = () => {
    savedName.current = item.name;
    setEditName(item.name);
    setEditBrand(item.brand ?? '');
    setEditSize(item.size ?? '');
    setEditBox(item.box);
    setEditStore(storeBoxes.find(b=>b.name===item.box)?.store_id || '');
    setEditLocker(storeBoxes.find(b=>b.name===item.box)?.locker_id??'');
    setDetailsMin(minQuantity != null ? String(minQuantity) : '');
    setIsEditing(true);
    onEditingChange?.(item, true);
  };

  const openDetails = () => {
    savedName.current = item.name;
    setEditName(item.name);
    setEditBrand(item.brand ?? '');
    setEditSize(item.size ?? '');
    setEditBox(item.box);
    setEditStore(storeBoxes.find(b=>b.name===item.box)?.store_id || '');
    setEditLocker(storeBoxes.find(b=>b.name===item.box)?.locker_id??'');
    setDetailsMin(minQuantity != null ? String(minQuantity) : '');
    setHistoryExpanded(false);
    setDetailsOpen(true);
    onEditingChange?.(item, true);
  };

  const initialDetails = { name: item.name, brand: item.brand ?? '', size: item.size ?? '', box: item.box, min: minQuantity ?? null };
  const draftDetails = {
    name: editName.trim() || savedName.current, brand: editBrand.trim(), size: editSize.trim(), box: editBox,
    min: detailsMin.trim() === '' ? null : Math.max(0, parseInt(detailsMin) || 0),
  };
  const autosave = useEditAutosave(detailsOpen || isEditing ? item.id : null, initialDetails, draftDetails, async draft => {
    if (storeBoxes.length && (!draft.box || !editBoxOptions.includes(draft.box))) {
      toast.error('Choose a box in this locker');
      return false;
    }
    if (draft.min !== (minQuantity ?? null)) {
      const { error } = await supabase.from('stock_items').update({ min_quantity: draft.min }).eq('id', item.id);
      if (error) throw error;
      setMinOverride(draft.min ?? undefined);
    }
    if (draft.name !== item.name || draft.box !== item.box || draft.brand !== (item.brand ?? '') || draft.size !== (item.size ?? '')) {
      const result = await onEditItem?.(item.id, { name: draft.name, box: draft.box,
        ...(draft.brand !== (item.brand ?? '') ? { brand: draft.brand } : {}),
        ...(draft.size !== (item.size ?? '') ? { size: draft.size } : {}) });
      if (result !== false) savedName.current = draft.name;
      return result;
    }
  });
  const closeEditor = async () => {
    if (closing) return;
    setClosing(true);
    if (await autosave.flush()) { setDetailsOpen(false); setIsEditing(false); onEditingChange?.(item, false); }
    else toast.error('Changes not saved. Please retry before closing.');
    setClosing(false);
  };
  const blurEditor = () => {
    if (!editName.trim()) setEditName(savedName.current);
    void autosave.flush();
  };
  const handleCreateBox = async () => {
    const name = newBoxName.trim();
    if (!name || !onCreateBox || !editLocker || creatingBox) return;
    setCreatingBox(true);
    const created = await onCreateBox(name, editStore, editLocker);
    setCreatingBox(false);
    if (!created) return;
    setEditBox(name);
    setNewBoxName('');
    setCreateBoxOpen(false);
  };
  const createBoxDialog = (
    <Dialog open={createBoxOpen} onOpenChange={setCreateBoxOpen}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader><DialogTitle>Create New Box</DialogTitle></DialogHeader>
        <form onSubmit={e => { e.preventDefault(); void handleCreateBox(); }} className="space-y-4">
          <Input aria-label="New box name" placeholder="Enter box name..." value={newBoxName} onChange={e => setNewBoxName(e.target.value)} autoFocus />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={creatingBox} onClick={() => setCreateBoxOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!newBoxName.trim() || !editLocker || creatingBox}>{creatingBox ? 'Creating…' : 'Create Box'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );

  const HISTORY_PREVIEW_COUNT = 3;
  const renderHistoryEntry = (entry: UsageEntry, idx: number) => (
    <div key={idx} className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <span className="min-w-0 break-words text-muted-foreground">
        {new Date(entry.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}
        {entry.actorUsername && <span className="ml-2 font-medium">{entry.actorUsername}</span>}
        {' '}
        {new Date(entry.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className={cn('flex-shrink-0 font-semibold', entry.quantity > 0 ? 'text-destructive' : 'text-success')}>
        {entry.quantity > 0 ? `-${entry.quantity}` : `+${Math.abs(entry.quantity)}`}
      </span>
    </div>
  );

  const renderHistory = (collapsible: boolean) => {
    const extra = collapsible ? itemHistory.slice(HISTORY_PREVIEW_COUNT) : [];
    return (
      <div className="pt-3">
        <p className="text-sm font-semibold text-foreground mb-2">Quantity Changes</p>
        {itemHistory.length > 0 ? (
          <>
            <div className="divide-y divide-border">
              {(collapsible ? itemHistory.slice(0, HISTORY_PREVIEW_COUNT) : itemHistory).map(renderHistoryEntry)}
            </div>
            {extra.length > 0 && (
              <>
                {historyExpanded && (
                  <div className="max-h-48 overflow-y-auto divide-y divide-border border-t border-border">
                    {extra.map((entry, idx) => renderHistoryEntry(entry, idx + HISTORY_PREVIEW_COUNT))}
                  </div>
                )}
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                    aria-label={historyExpanded ? 'Show fewer quantity changes' : `Show all quantity changes (${extra.length} more)`}
                    title={historyExpanded ? 'Show fewer' : `Show all (${extra.length} more)`}
                    aria-expanded={historyExpanded}
                    onClick={() => setHistoryExpanded(e => !e)}
                  >
                    {historyExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </>
            )}
          </>
        ) : <p className="text-xs text-muted-foreground italic">No changes recorded</p>}
      </div>
    );
  };

  if (isEditing) {
    return (
      <>
      <div onBlur={blurEditor} className="border-b border-border p-3 bg-accent/20 space-y-2">
        <div className="space-y-2">
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Product name"
            autoFocus
          />
          <div className="grid grid-cols-2 gap-2">
            <Input aria-label="Brand" placeholder="Brand (optional)" value={editBrand} onChange={e => setEditBrand(e.target.value)} />
            <Input aria-label="Size / Unit" placeholder="e.g. 500ml" value={editSize} onChange={e => setEditSize(e.target.value)} />
          </div>
          {stores.length > 0 && <Select value={editStore} onValueChange={chooseStore}><SelectTrigger aria-label="Item store"><SelectValue /></SelectTrigger><SelectContent>{stores.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>}
          <Select value={editLocker} onValueChange={chooseLocker}><SelectTrigger aria-label="Item locker"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent>{lockers.filter(l=>l.store_id===editStore).map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
          <BoxPicker value={editBox} options={editBoxOptions} onChange={setEditBox} label="Choose a box in this locker" />
              {!editBox && <p className="text-xs text-muted-foreground">Choose a box in this locker.</p>}
              {onCreateBox && <Button type="button" size="sm" variant="ghost" disabled={!editLocker} onClick={() => setCreateBoxOpen(true)}><Plus className="mr-1 h-4 w-4" />Create box</Button>}
        </div>
        <div className="flex items-center justify-end gap-2">
          <EditSaveStatus status={autosave.status} onRetry={() => void autosave.flush()} />
          <Button variant="ghost" size="icon" aria-label="Close editor" disabled={closing} onClick={() => void closeEditor()}><X className="h-4 w-4" /></Button>
        </div>
      </div>
      {createBoxDialog}
      </>
    );
  }

  return (
    <div
      className="border-b border-border/60 last:border-b-0"
    >
      <MobileSwipeActions
        itemName={item.name}
        canDelete={canDelete}
        onEdit={handleStartEdit}
        onHistory={() => setHistoryOpen(true)}
        onDelete={() => onDelete(item.id)}
        className={cn(
        "inventory-row relative border-l-2 border-l-transparent bg-card",
        (low || item.quantity === 0) && "before:absolute before:-left-0.5 before:top-2 before:bottom-2 before:w-0.5 before:pointer-events-none before:content-['']",
        item.quantity === 0 ? "before:bg-destructive" : low && "before:bg-warning",
        item.quantity === 0 && "opacity-50"
      )}
      >
      <div className="group flex items-center gap-2 px-3 py-3">
        {/* Checkbox */}
        <Button variant="ghost" size="icon"
          aria-label={`Send ${item.name} to Deck Order`}
          aria-pressed={!!isSelected}
          onClick={() => onSelect?.(item.id)}
          title="Send to Deck Order"
          className={cn("h-8 w-8 flex-shrink-0 rounded-full border border-border/60 bg-background text-muted-foreground shadow-sm transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary active:scale-95 motion-reduce:transform-none", isSelected && "border-primary/30 bg-primary/10 text-primary")}
        >
          <NotebookPen className="h-4 w-4" />
        </Button>
        
        {/* Name & Box */}
        <div 
          className="flex-1 min-w-0 px-1 -mx-1"
        >
          <div className="flex items-center gap-1 flex-wrap">
            <p className="text-sm text-foreground break-words">
              <ProductName item={item} badges />
            </p>
            {item.quantity === 0 && (
              <span
                title="Out of stock"
                className="flex-shrink-0 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold leading-none text-destructive-foreground"
              >
                OUT
              </span>
            )}
            {showBox && item.box && (
              <span className="max-w-full break-words rounded-md border border-border/60 bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {(()=>{const b=storeBoxes.find(x=>x.name===item.box);const st=stores.find(x=>x.id===b?.store_id)?.name;return st?`${st} · ${item.box}`:item.box;})()}
              </span>
            )}
          </div>
        </div>
        
        {/* Quantity stepper */}
        <div className="flex h-9 flex-shrink-0 items-center gap-0.5 rounded-full border border-border/80 bg-muted/40 p-0.5 shadow-sm transition-colors focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
            title="Decrease quantity"
            aria-label={`Decrease ${item.name} quantity`}
            onClick={() => onUpdateQuantity(item.id, -1)}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={item.quantity}
            onChange={(e) => onUpdateQuantityDirect(item.id, parseInt(e.target.value.replace(/\D/g, '')) || 0)}
            title={low ? `At or below minimum stock (${minQuantity})` : undefined}
            aria-label={`${item.name} quantity`}
            className="h-7 w-10 rounded-full bg-transparent text-center text-sm font-semibold tabular-nums text-foreground focus:outline-none focus:bg-background focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
            title="Increase quantity"
            aria-label={`Increase ${item.name} quantity`}
            onClick={() => onUpdateQuantity(item.id, 1)}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop row actions */}
        <div className="hidden md:flex flex-shrink-0 items-center ml-2">
          <Button title="Edit, history and minimum stock" aria-label={`Manage ${item.name}`} variant="ghost" size="icon"
            className="h-8 w-8 rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95 motion-reduce:transform-none" onClick={openDetails}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      </MobileSwipeActions>
      <Dialog open={detailsOpen} onOpenChange={open => { if (!open) void closeEditor(); }}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100vw-2rem)] sm:max-w-md md:max-w-[900px] max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-3 pr-6">Edit Item <EditSaveStatus status={autosave.status} onRetry={() => void autosave.flush()} /></DialogTitle>
          </DialogHeader>
          <form onBlur={blurEditor} onSubmit={e => { e.preventDefault(); void autosave.flush(); }} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor={`name-${item.id}`}>Product name</Label>
              <Input id={`name-${item.id}`} value={editName} onChange={e => setEditName(e.target.value)} disabled={closing || !onEditItem} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label htmlFor={`brand-${item.id}`}>Brand</Label><Input id={`brand-${item.id}`} placeholder="Optional" value={editBrand} onChange={e => setEditBrand(e.target.value)} disabled={closing || !onEditItem} /></div>
              <div className="space-y-1"><Label htmlFor={`size-${item.id}`}>Size / Unit</Label><Input id={`size-${item.id}`} placeholder="e.g. 500ml" value={editSize} onChange={e => setEditSize(e.target.value)} disabled={closing || !onEditItem} /></div>
            </div>
            {stores.length > 0 && <div className="space-y-1"><Label>Store / Section</Label><Select value={editStore} onValueChange={chooseStore}><SelectTrigger aria-label="Item store"><SelectValue /></SelectTrigger><SelectContent>{stores.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>}
            <div className="space-y-1"><Label>Locker</Label><Select value={editLocker} onValueChange={chooseLocker}><SelectTrigger aria-label="Item locker"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent>{lockers.filter(l=>l.store_id===editStore).map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1">
              <Label className="block min-h-10 sm:min-h-0" htmlFor={`box-${item.id}`}>Box / location</Label>
              <BoxPicker value={editBox} options={editBoxOptions} onChange={setEditBox} label="Choose a box in this locker" />
              {!editBox && <p className="text-xs text-muted-foreground">Choose a box in this locker.</p>}
              {onCreateBox && <Button type="button" size="sm" variant="ghost" disabled={!editLocker} onClick={() => setCreateBoxOpen(true)}><Plus className="mr-1 h-4 w-4" />Create box</Button>}
            </div>
            <div className="min-w-0 space-y-1">
              <Label className="block min-h-10 sm:min-h-0" htmlFor={`details-min-${item.id}`}>Minimum stock alert</Label>
              <Input id={`details-min-${item.id}`} type="number" min={0} placeholder="Off" value={detailsMin} onChange={e => setDetailsMin(e.target.value)} disabled={closing} />
            </div>
            </div>
            <div className="border-t border-border">{renderHistory(true)}</div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {canDelete && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={closing} onClick={async () => { if (await autosave.flush()) { setDetailsOpen(false); onEditingChange?.(item, false); onDelete(item.id); } }}>
                <Trash2 className="mr-1 h-4 w-4" />Delete Item
              </Button>}

            </div>
          </form>
        </DialogContent>
      </Dialog>
      {createBoxDialog}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-2xl overflow-y-auto rounded-t-lg px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] motion-reduce:transition-none">
          <SheetHeader className="pr-6 text-left">
            <SheetTitle className="break-words">{item.name}</SheetTitle>
            <SheetDescription className="break-words">{item.box} · Stock history</SheetDescription>
          </SheetHeader>
          <div className="mt-5 border-y border-border py-4 flex items-center justify-between gap-3">
            <label htmlFor={`min-${item.id}`} className="text-xs font-medium text-muted-foreground">Minimum stock alert</label>
            <Input
              id={`min-${item.id}`}
              type="number"
              min={0}
              placeholder="Off"
              value={minDraft ?? (minQuantity != null ? String(minQuantity) : '')}
              onFocus={() => setMinDraft(minQuantity != null ? String(minQuantity) : '')}
              onChange={(e) => setMinDraft(e.target.value)}
              onBlur={saveMin}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              className="w-16 h-7 text-center px-1 text-sm"
              title="Alert when quantity is at or below this number (leave blank for no alert)"
            />
          </div>
          {renderHistory(false)}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default StockItemRow;
