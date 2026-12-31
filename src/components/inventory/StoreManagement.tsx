import { ReactNode, useMemo, useState } from 'react';
import { Check, ChevronRight, MoreHorizontal, Pencil, Plus, Printer, QrCode, Search, Trash2, ArrowRightLeft, X } from 'lucide-react';
import { printLockerLabel, printLockerLabels } from '@/lib/lockerQr';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { InventoryStore, InventoryBox, InventoryLocker, canDeleteLocation, sortLocations } from '@/lib/inventoryStores';
import { StockItem } from '@/types/inventory';

export interface LocationHierarchy {
  stores: InventoryStore[]; lockers: InventoryLocker[]; boxes: InventoryBox[];
  saveStore: (name: string, id?: string) => Promise<boolean>;
  saveLocker: (name: string, store: string, id?: string) => Promise<boolean>;
  assignBox: (box: string, locker: string) => Promise<boolean>;
  createBox: (name: string, store: string, locker?: string) => Promise<boolean>;
  deleteLocation: (type: 'store' | 'locker' | 'box', id: string) => Promise<boolean>;
  renameLocationBox: (oldName: string, newName: string) => Promise<boolean>;
}
type LocationType = 'store' | 'locker' | 'box';
type Target = { type: LocationType; id: string; name: string };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : word.endsWith('x') ? 'es' : 's'}`;

export default function StoreManagement({ open, onOpenChange, stores, lockers, boxes, items = [], vesselName = '', saveStore, saveLocker, assignBox, createBox, deleteLocation, renameLocationBox }: { open: boolean; onOpenChange: (o: boolean) => void; items?: StockItem[]; vesselName?: string } & LocationHierarchy) {
  const [store, setStore] = useState('');
  const [locker, setLocker] = useState('');
  // Phones show one level at a time; wider screens show all three side by side.
  const [step, setStep] = useState<LocationType>('store');
  const [storeName, setStoreName] = useState('');
  const [lockerName, setLockerName] = useState('');
  const [boxName, setBoxName] = useState('');
  const [editing, setEditing] = useState<Target | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const [moving, setMoving] = useState<{ box: string; locker: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [printing, setPrinting] = useState(false);

  const orderedStores = sortLocations(stores);
  const activeStore = stores.some(s => s.id === store) ? store : orderedStores[0]?.id ?? '';
  const storeLockers = sortLocations(lockers.filter(l => l.store_id === activeStore));
  const activeLocker = storeLockers.some(l => l.id === locker) ? locker : storeLockers[0]?.id ?? '';
  const selectedStore = stores.find(s => s.id === activeStore);
  const selectedLocker = lockers.find(l => l.id === activeLocker);
  const lockerBoxes = sortLocations(boxes.filter(b => b.store_id === activeStore && !!activeLocker && b.locker_id === activeLocker));
  const looseBoxes = sortLocations(boxes.filter(b => b.store_id === activeStore && !b.locker_id));
  const term = search.trim().toLowerCase();
  const matches = (b: InventoryBox) => !term || b.name.toLowerCase().includes(term);
  const itemCounts = useMemo(() => { const m = new Map<string, number>(); for (const i of items) m.set(i.box, (m.get(i.box) ?? 0) + 1); return m; }, [items]);
  const moveTargets = useMemo(() => sortLocations(stores).flatMap(s => sortLocations(lockers.filter(l => l.store_id === s.id)).map(l => ({ id: l.id, label: `${s.name} · ${l.name}` }))), [stores, lockers]);

  const run = async (fn: () => Promise<boolean>, done: () => void) => { if (busy) return; setBusy(true); try { if (await fn()) done(); } finally { setBusy(false); } };
  const rename = () => { if (!editing) return; void run(() => editing.type === 'store' ? saveStore(editing.name, editing.id) : editing.type === 'locker' ? saveLocker(editing.name, activeStore, editing.id) : renameLocationBox(editing.id, editing.name), () => setEditing(null)); };
  const printAll = async () => { if (!selectedStore || printing) return; setPrinting(true); try { await printLockerLabels(selectedStore, storeLockers, vesselName); } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to print locker labels.'); } finally { setPrinting(false); } };
  const printOne = (id: string) => { const l = lockers.find(x => x.id === id); const s = stores.find(x => x.id === l?.store_id); if (s && l) void printLockerLabel(s, l, vesselName).catch(e => toast.error(e instanceof Error ? e.message : 'Unable to print locker label.')); };
  const chooseStore = (id: string) => { setStore(id); setLocker(''); setSearch(''); setEditing(null); setStep('locker'); };
  const chooseLocker = (id: string) => { setLocker(id); setSearch(''); setEditing(null); setStep('box'); };

  const row = (type: LocationType, id: string, name: string, detail: string, selected = false, onSelect?: () => void) => {
    if (editing?.type === type && editing.id === id) return <form key={id} className="flex items-center gap-1 py-0.5" onSubmit={e => { e.preventDefault(); rename(); }}>
      <Input autoFocus className="h-9" aria-label={`New ${type} name`} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
      <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Save location name" title="Save name" disabled={busy || !editing.name.trim()}><Check className="h-4 w-4" /></Button>
      <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Cancel rename" title="Cancel" onClick={() => setEditing(null)}><X className="h-4 w-4" /></Button>
    </form>;
    const allowed = canDeleteLocation(type, id, stores, lockers, boxes, items);
    const blocked = type === 'box' ? 'Move or delete its items first' : type === 'store' && stores.length === 1 ? 'Keep at least one store' : `Empty this ${type} first`;
    const label = <><span className="min-w-0 flex-1 break-words text-sm font-medium">{name}</span><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{detail}</span></>;
    return <div key={id} className={cn('flex items-center rounded-md border border-transparent transition-colors', selected ? 'border-accent/30 bg-accent/10' : onSelect && 'hover:bg-muted/60')}>
      {onSelect
        ? <button type="button" aria-current={selected ? 'true' : undefined} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-md py-2 pl-3 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={onSelect}>{label}<ChevronRight className={cn('h-4 w-4 shrink-0', selected ? 'text-accent' : 'text-muted-foreground/60')} /></button>
        : <div className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 py-2 pl-3 pr-1">{label}</div>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-9 w-9 shrink-0 text-muted-foreground" disabled={busy} title={`Actions for ${name}`} aria-label={`Actions for ${type} ${name}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56" onCloseAutoFocus={e => e.preventDefault()}>
          <DropdownMenuItem onSelect={() => setEditing({ type, id, name })}><Pencil className="mr-2 h-4 w-4" />Rename</DropdownMenuItem>
          {type === 'locker' && <DropdownMenuItem onSelect={() => printOne(id)}><QrCode className="mr-2 h-4 w-4" />Print QR label</DropdownMenuItem>}
          {type === 'box' && <DropdownMenuItem disabled={moveTargets.length < 2} onSelect={() => setMoving({ box: id, locker: boxes.find(b => b.name === id)?.locker_id ?? '' })}><ArrowRightLeft className="mr-2 h-4 w-4" />Move to another locker</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!allowed} className="text-destructive focus:text-destructive" onSelect={() => setDeleting({ type, id, name })}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
          {!allowed && <p className="px-2 pb-1.5 text-xs text-muted-foreground">{blocked}</p>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>;
  };

  const column = (type: LocationType, title: string, context: string, action: ReactNode, addForm: ReactNode, children: ReactNode) =>
    <section aria-label={title} className={cn('min-h-0 min-w-0 flex-1 flex-col md:flex', step === type ? 'flex' : 'hidden')}>
      <div className="flex min-h-[52px] items-center justify-between gap-2 px-4 pt-3">
        <div className="min-w-0"><h3 className="text-sm font-semibold">{title}</h3><p className="truncate text-xs text-muted-foreground">{context}</p></div>
        {action}
      </div>
      <div className="px-4 pb-3 pt-2">{addForm}</div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto border-t border-border/70 px-3 py-2">{children}</div>
    </section>;
  const addForm = (label: string, value: string, set: (v: string) => void, disabled: boolean, submit: () => void) =>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); submit(); }}>
      <Input className="h-9" aria-label={`${label} name`} placeholder={`New ${label.toLowerCase()} name`} value={value} disabled={disabled} onChange={e => set(e.target.value)} />
      <Button size="sm" className="h-9 shrink-0" aria-label={`Add ${label.toLowerCase()}`} disabled={busy || disabled || !value.trim()}><Plus className="mr-1 h-4 w-4" />Add</Button>
    </form>;
  const empty = (text: string) => <p className="px-2 py-6 text-center text-sm text-muted-foreground">{text}</p>;
  const crumb = 'min-w-0 truncate rounded px-1.5 py-1 font-medium text-accent disabled:text-foreground';

  return <>
    <Dialog open={open} onOpenChange={o => { if (!busy) onOpenChange(o); }}>
      <DialogContent aria-describedby={undefined} className="flex h-[min(88dvh,640px)] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 md:max-w-[900px]">
        <DialogHeader className="border-b border-border px-4 py-3 text-left"><DialogTitle>Manage locations</DialogTitle></DialogHeader>
        <nav aria-label="Location path" className="flex items-center gap-0.5 border-b border-border bg-muted/30 px-2.5 py-1.5 text-sm md:hidden">
          <button type="button" className={crumb} disabled={step === 'store'} onClick={() => setStep('store')}>Stores</button>
          {step !== 'store' && <><ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><button type="button" className={crumb} disabled={step === 'locker'} onClick={() => setStep('locker')}>{selectedStore?.name}</button></>}
          {step === 'box' && <><ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span className="min-w-0 truncate px-1.5 py-1 font-medium">{selectedLocker?.name}</span></>}
        </nav>
        <div className="flex min-h-0 flex-1 md:divide-x md:divide-border">
          {column('store', 'Stores', plural(stores.length, 'store'), null,
            addForm('Store', storeName, setStoreName, false, () => void run(() => saveStore(storeName), () => setStoreName(''))),
            orderedStores.length ? orderedStores.map(s => row('store', s.id, s.name, plural(lockers.filter(l => l.store_id === s.id).length, 'locker'), s.id === activeStore, () => chooseStore(s.id))) : empty('Add your first store above.'))}
          {column('locker', 'Lockers', selectedStore ? `in ${selectedStore.name}` : 'Choose a store',
            <Button type="button" variant="outline" size="sm" className="h-8 shrink-0" disabled={printing || !storeLockers.length} onClick={() => void printAll()} title="Print a QR label for every locker in this store"><Printer className="mr-1.5 h-4 w-4" />{printing ? 'Preparing…' : 'Print all labels'}</Button>,
            addForm('Locker', lockerName, setLockerName, !activeStore, () => void run(() => saveLocker(lockerName, activeStore), () => setLockerName(''))),
            storeLockers.length ? storeLockers.map(l => row('locker', l.id, l.name, plural(boxes.filter(b => b.locker_id === l.id).length, 'box'), l.id === activeLocker, () => chooseLocker(l.id))) : empty(activeStore ? 'No lockers in this store yet.' : 'Add a store first.'))}
          {column('box', 'Boxes / shelves', selectedLocker ? `in ${selectedLocker.name}` : 'Choose a locker', null,
            addForm('Box', boxName, setBoxName, !activeLocker, () => void run(() => createBox(boxName, activeStore, activeLocker), () => setBoxName(''))),
            <>
              {lockerBoxes.length + looseBoxes.length > 5 && <div className="relative pb-1"><Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="h-9 pl-8" aria-label="Search box locations" placeholder="Search boxes…" value={search} onChange={e => setSearch(e.target.value)} /></div>}
              {lockerBoxes.filter(matches).map(b => row('box', b.name, b.name, plural(itemCounts.get(b.name) ?? 0, 'item')))}
              {!lockerBoxes.length && empty(activeLocker ? 'No boxes in this locker yet.' : 'Add a locker first.')}
              {!!lockerBoxes.length && !!term && !lockerBoxes.some(matches) && !looseBoxes.some(matches) && empty('No boxes match your search.')}
              {looseBoxes.some(matches) && <><p className="px-2 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">No locker assigned</p>{looseBoxes.filter(matches).map(b => row('box', b.name, b.name, plural(itemCounts.get(b.name) ?? 0, 'item')))}</>}
            </>)}
        </div>
      </DialogContent>
    </Dialog>
    <Dialog open={!!moving} onOpenChange={o => { if (!o && !busy) setMoving(null); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle className="break-words">Move “{moving?.box}”</DialogTitle></DialogHeader>
        <Select value={moving?.locker ?? ''} onValueChange={v => moving && setMoving({ ...moving, locker: v })}>
          <SelectTrigger aria-label="Move to locker"><SelectValue placeholder="Choose locker" /></SelectTrigger>
          <SelectContent>{moveTargets.map(l => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}</SelectContent>
        </Select>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setMoving(null)}>Cancel</Button>
          <Button disabled={busy || !moving?.locker || moving.locker === (boxes.find(b => b.name === moving.box)?.locker_id ?? '')} onClick={() => { if (moving) void run(() => assignBox(moving.box, moving.locker), () => setMoving(null)); }}>Move box</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={!!deleting} onOpenChange={o => { if (!o && !busy) setDeleting(null); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Delete {deleting?.type}?</DialogTitle></DialogHeader>
        <p className="break-words text-sm text-muted-foreground">“{deleting?.name}” will be permanently removed.</p>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="destructive" disabled={busy} onClick={() => { if (deleting) void run(() => deleteLocation(deleting.type, deleting.id), () => setDeleting(null)); }}>Delete location</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
