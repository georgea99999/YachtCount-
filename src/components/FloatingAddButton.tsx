import BoxPicker from '@/components/inventory/BoxPicker';
import { boxesInLocker, InventoryBox, InventoryStore, InventoryLocker } from '@/lib/inventoryStores';
import { useEffect, useRef } from 'react';
import { StockDetails } from '@/lib/stockProduct';
import { useState } from 'react';
import { Plus, X, Table2, Trash2, Pencil, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import BulkAddDialog from '@/components/inventory/BulkAddDialog';

interface FloatingAddButtonProps {
  onAddItem: (name: string, quantity: number, box: string, details?: StockDetails & { minQuantity?: number }) => void | boolean | Promise<void | boolean>;
  onAddItems: (items: ({ name: string; quantity: number; box: string } & StockDetails)[]) => void;
  stores?: InventoryStore[];
  lockers?: InventoryLocker[];
  selectedLocker?: string;
  onCreateLocker?: (name:string,store:string)=>Promise<boolean>;
  storeBoxes?: InventoryBox[];
  selectedStore?: string;
  onCreateStore?: (name:string)=>Promise<boolean>;
  onCreateStoreBox?: (name:string,store:string,locker?:string)=>Promise<boolean>;
  customBoxes: string[];
  existingBoxes: string[];
  onAddCustomBox: (boxName: string) => void;
  canDeleteBoxes: boolean;
  onDeleteBox: (boxName: string) => Promise<{ error: string | null }>;
  onRenameBox?: (oldName: string, newName: string) => void;
}

const FloatingAddButton = ({ onAddItem, onAddItems, customBoxes, existingBoxes, onAddCustomBox, canDeleteBoxes, onDeleteBox, onRenameBox, stores = [], lockers = [], selectedLocker = '', onCreateLocker, storeBoxes = [], selectedStore = '', onCreateStore, onCreateStoreBox }: FloatingAddButtonProps) => {
  const [itemLocker,setItemLocker]=useState(selectedLocker);
  const [createLockerOpen,setCreateLockerOpen]=useState(false);
  const [lockerName,setLockerName]=useState('');
  const [itemStore,setItemStore]=useState(selectedStore === 'unassigned' ? '' : selectedStore);
  useEffect(()=>{setItemStore(selectedStore);setItemLocker(selectedLocker);setNewItemBox('');},[selectedStore,selectedLocker]);
  const [createStoreOpen,setCreateStoreOpen]=useState(false);
  const [storeName,setStoreName]=useState('');
  const [showForm, setShowForm] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [newItemQty, setNewItemQty] = useState(1);
  const [minQuantity, setMinQuantity] = useState('');
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const focusNext = useRef(false);
  useEffect(() => {
    if (!saving && focusNext.current) {
      focusNext.current = false;
      nameInput.current?.focus();
    }
  }, [saving]);
  const [newItemBox, setNewItemBox] = useState('');
  const [showCreateBoxDialog, setShowCreateBoxDialog] = useState(false);
  const [newBoxName, setNewBoxName] = useState('');
  const [showManageBoxes, setShowManageBoxes] = useState(false);
  const [boxToDelete, setBoxToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [boxToRename, setBoxToRename] = useState<string | null>(null);
  const [boxRenameValue, setBoxRenameValue] = useState('');

  const allBoxOptions = Array.from(new Set([...existingBoxes, ...customBoxes])).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  const handleDeleteBox = async () => {
    if (!boxToDelete || deleting) return;
    setDeleting(true);
    try {
      const result = await onDeleteBox(boxToDelete);
      if (result.error) { toast.error(result.error); return; }
      if (newItemBox === boxToDelete) setNewItemBox('');
      toast.success(`Deleted "${boxToDelete}"`);
      setBoxToDelete(null);
    } catch {
      toast.error('Unable to delete this box. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleRenameBox = async () => {
    const oldName = boxToRename;
    const next = boxRenameValue.trim();
    if (oldName && next && next !== oldName && onRenameBox) {
      try { await onRenameBox(oldName, next); } catch { toast.error('Could not rename box'); return; }
      if (newItemBox === oldName) setNewItemBox(next);
      toast.success(`Renamed "${oldName}" to "${next}"`);
    }
    setBoxToRename(null);
  };

  const handleAddItem = async (addAnother = false) => {
    if (saveInFlight.current || !newItemName.trim() || !newItemBox || !itemLocker) return;
    saveInFlight.current = true;
    setSaving(true);
    try {
      const saved = await onAddItem(newItemName.trim(), newItemQty, newItemBox, {
        brand: brand.trim(), size: size.trim(),
        minQuantity: minQuantity === '' ? undefined : Number(minQuantity),
      });
      if (saved === false) throw new Error('Save failed');
      setBrand(''); setSize('');
      setNewItemName('');
      setNewItemQty(1);
      setMinQuantity('');
      toast.success(`Added "${newItemName.trim()}"`);
      if (addAnother) focusNext.current = true;
      else setShowForm(false);
    } catch {
      toast.error('Could not add this item. Your details are kept — please try again.');
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  const handleCreateBox = async () => {
    if (newBoxName.trim()) {
      if (onCreateStoreBox) { if (!await onCreateStoreBox(newBoxName.trim(),itemStore,itemLocker)) return; } else onAddCustomBox(newBoxName.trim());
      setNewItemBox(newBoxName.trim());
      setNewBoxName('');
      setShowCreateBoxDialog(false);
    }
  };

  const handleBoxChange = (value: string) => {
    if (value === '__create_new__') {
      setShowCreateBoxDialog(true);
    } else {
      setNewItemBox(value);
    }
  };

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setShowForm(true)}
          className="w-14 h-14 rounded-full shadow-lg btn-add"
          aria-label="Add new stock item"
          title="Add new stock item"
        >
          <Plus className="h-6 w-6" />
        </Button>
      </div>

      <Dialog open={showForm} onOpenChange={open => { if (!saveInFlight.current) setShowForm(open); }}>
        <DialogContent aria-describedby={undefined} className="flex max-h-[90dvh] w-[calc(100vw-2rem)] flex-col gap-3 overflow-hidden p-4 sm:max-w-md sm:p-6 md:max-w-[900px]">
          <DialogHeader>
            <DialogTitle>Add New Item</DialogTitle>
          </DialogHeader>
          <form onSubmit={e => { e.preventDefault(); void handleAddItem(); }} onKeyDown={e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              if (e.currentTarget.reportValidity()) void handleAddItem(true);
            }
          }} className="flex min-h-0 flex-col gap-3">
            <div className="min-h-0 overflow-y-auto pr-1">
            <fieldset disabled={saving} className="min-w-0 space-y-3">
            <div className="space-y-1">
              <Label htmlFor="new-stock-name">Product name</Label>
              <Input
                id="new-stock-name"
                ref={nameInput}
                type="text"
                placeholder="Item name..."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label htmlFor="new-stock-brand">Brand</Label><Input id="new-stock-brand" placeholder="Optional" value={brand} onChange={e => setBrand(e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="new-stock-size">Size / Unit</Label><Input id="new-stock-size" placeholder="e.g. 500ml" value={size} onChange={e => setSize(e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex min-h-6 items-center justify-between gap-1"><Label>Store / Section</Label>{onCreateStore && <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label="Create store" title="Create store" onClick={()=>setCreateStoreOpen(true)}><Plus className="h-4 w-4" /></Button>}</div>
                <Select value={itemStore} onValueChange={v=>{setItemStore(v);setItemLocker('');setNewItemBox('');}}><SelectTrigger aria-label="New item store"><SelectValue placeholder="Choose store" /></SelectTrigger><SelectContent>{stores.map(store=><SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex min-h-6 items-center justify-between gap-1"><Label>Locker</Label>{onCreateLocker && <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" disabled={!itemStore} aria-label="Create locker" title="Create locker" onClick={()=>setCreateLockerOpen(true)}><Plus className="h-4 w-4" /></Button>}</div>
                <Select value={itemLocker} onValueChange={v=>{setItemLocker(v);setNewItemBox('');}}><SelectTrigger aria-label="New item locker"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent>{lockers.filter(l=>l.store_id===itemStore).map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="col-span-2 min-w-0 space-y-1">
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <Label>Box / Shelf\u00a0</Label>
                  <Button type="button" size="sm" variant="ghost" className="h-6 px-1 text-xs" disabled={!itemLocker} onClick={()=>setShowCreateBoxDialog(true)}><Plus className="mr-1 h-3 w-3" />Create box</Button>
                </div>
                <BoxPicker value={newItemBox} options={boxesInLocker(storeBoxes,itemStore,itemLocker)} onChange={setNewItemBox} />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor="new-stock-quantity" className="flex min-h-6 items-center">Quantity</Label>
                <Input
                  id="new-stock-quantity"
                  type="number"
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(parseInt(e.target.value) || 1)}
                  min={1}
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor="new-stock-minimum" className="flex min-h-6 items-center">Min stock alert</Label>
                <Input id="new-stock-minimum" type="number" min={0} step={1} placeholder="Optional" value={minQuantity} onChange={e => setMinQuantity(e.target.value)} />
              </div>
            </div>
            </fieldset>
            </div>
            <div className="shrink-0 space-y-2 border-t pt-2">
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0">
              {canDeleteBoxes && (
                <Button type="button" variant="ghost" size="sm" disabled={saving} className="h-8 px-2 text-xs text-muted-foreground" onClick={() => setShowManageBoxes(true)}>
                  <Trash2 className="h-4 w-4 mr-1" /> Manage boxes
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving} className="h-8 px-2 text-xs text-muted-foreground"
                onClick={() => { setShowForm(false); setShowBulkDialog(true); }}
              >
                <Table2 className="h-4 w-4 mr-1" />
                Bulk entry sheet
              </Button>
              <Button type="button" variant="ghost" size="sm" className="ml-auto h-8 px-2 text-xs" disabled={saving} onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
            <DialogFooter className="grid grid-cols-2 gap-2 sm:flex sm:space-x-0">
              <Button type="submit" variant="outline" className="px-2 text-xs sm:px-4 sm:text-sm" disabled={saving || !newItemName.trim() || !newItemBox || !itemLocker} onClick={e => {
                e.preventDefault();
                if (e.currentTarget.form?.reportValidity()) void handleAddItem(true);
              }}>Add &amp; add another</Button>
              <Button type="submit" disabled={saving || !newItemName.trim() || !newItemBox || !itemLocker}>{saving ? 'Adding…' : 'Add Item'}</Button>
            </DialogFooter>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Add Dialog */}
      <Dialog open={showManageBoxes} onOpenChange={setShowManageBoxes}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Manage boxes</DialogTitle></DialogHeader>
          <div className="max-h-80 overflow-y-auto divide-y">
            {allBoxOptions.length === 0 && <p className="py-4 text-muted-foreground">No boxes</p>}
            {allBoxOptions.map(box => {
              const hasStock = existingBoxes.includes(box);
              const isRenaming = boxToRename === box;
              return <div key={box} className="flex items-center gap-3 py-3">
                {isRenaming ? (
                  <>
                    <Input
                      value={boxRenameValue}
                      onChange={(e) => setBoxRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameBox();
                        if (e.key === 'Escape') setBoxToRename(null);
                      }}
                      className="h-8 flex-1"
                      autoFocus
                    />
                    <Button variant="ghost" size="icon" title="Save box name" aria-label="Save box name" onClick={handleRenameBox} className="shrink-0 text-primary hover:text-primary/80"><Check className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" title="Cancel box rename" aria-label="Cancel box rename" onClick={() => setBoxToRename(null)} className="shrink-0 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></Button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1"><p className="break-words font-medium">{box}</p><p className="text-xs text-muted-foreground">{hasStock ? 'Move items to another box first' : 'Empty box'}</p></div>
                    {onRenameBox && (
                      <Button variant="ghost" size="icon" title={`Rename ${box}`} aria-label={`Rename ${box}`} onClick={() => { setBoxToRename(box); setBoxRenameValue(box); }} className="shrink-0 text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></Button>
                    )}
                    <Button variant="ghost" size="icon" disabled={hasStock} title={hasStock ? 'Move items out before deleting' : `Delete ${box}`} aria-label={`Delete ${box}`} onClick={() => setBoxToDelete(box)} className="shrink-0 text-destructive"><Trash2 className="h-4 w-4" /></Button>
                  </>
                )}
              </div>;
            })}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={boxToDelete !== null} onOpenChange={open => { if (!open && !deleting) setBoxToDelete(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Delete box?</DialogTitle></DialogHeader>
          <p className="break-words text-sm text-muted-foreground">Delete “{boxToDelete}” from the box list? This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setBoxToDelete(null)}>Cancel</Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void handleDeleteBox()}>{deleting ? 'Deleting…' : 'Delete box'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <BulkAddDialog
        open={showBulkDialog}
        onOpenChange={setShowBulkDialog}
        stores={stores}
        lockers={lockers}
        selectedLocker={itemLocker}
        storeBoxes={storeBoxes}
        selectedStore={itemStore}
        onCreateStoreBox={onCreateStoreBox}
        existingBoxes={existingBoxes}
        customBoxes={customBoxes}
        onAddCustomBox={onAddCustomBox}
        onAddItems={onAddItems}
      />

      <Dialog open={createStoreOpen} onOpenChange={setCreateStoreOpen}><DialogContent><DialogHeader><DialogTitle>Create store</DialogTitle></DialogHeader><Input aria-label="New store name" value={storeName} onChange={e=>setStoreName(e.target.value)} placeholder="Store name" /><Button disabled={!storeName.trim()} onClick={async()=>{if(await onCreateStore?.(storeName)){setStoreName('');setCreateStoreOpen(false);}}}>Add store</Button></DialogContent></Dialog>
      <Dialog open={createLockerOpen} onOpenChange={setCreateLockerOpen}><DialogContent><DialogHeader><DialogTitle>Create locker</DialogTitle></DialogHeader><Input aria-label="New locker name" value={lockerName} onChange={e=>setLockerName(e.target.value)} placeholder="Locker name"/><Button disabled={!itemStore||!lockerName.trim()} onClick={async()=>{if(await onCreateLocker?.(lockerName,itemStore)){setLockerName('');setCreateLockerOpen(false);}}}>Add locker</Button></DialogContent></Dialog>
      {/* Create New Box Dialog */}
      <Dialog open={showCreateBoxDialog} onOpenChange={setShowCreateBoxDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Box</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              type="text"
              placeholder="Enter box name..."
              value={newBoxName}
              onChange={(e) => setNewBoxName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateBox()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateBoxDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateBox} disabled={!newBoxName.trim() || !itemLocker}>
              Create Box
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default FloatingAddButton;
