import { useState } from 'react';
import { Pencil, Plus, Check, X, Trash2, QrCode, Printer, ArrowUp, ArrowDown, ArrowDownAZ } from 'lucide-react';
import { printLockerLabel, printLockerLabels } from '@/lib/lockerQr';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InventoryStore, InventoryBox, InventoryLocker, canDeleteLocation, sortLocations, moveLocation, alphabetizeLocations } from '@/lib/inventoryStores';
import { StockItem } from '@/types/inventory';
export interface LocationHierarchy {
 stores:InventoryStore[]; lockers:InventoryLocker[]; boxes:InventoryBox[];
 saveStore:(name:string,id?:string,order?:number)=>Promise<boolean>;
 saveLocker:(name:string,store:string,id?:string)=>Promise<boolean>;
 assignBox:(box:string,locker:string)=>Promise<boolean>;
 createBox:(name:string,store:string,locker?:string)=>Promise<boolean>;
 deleteLocation:(type:'store'|'locker'|'box',id:string)=>Promise<boolean>;
 renameLocationBox:(oldName:string,newName:string)=>Promise<boolean>;
 reorderLocation?:(type:'store'|'locker'|'box',id:string,order:string[])=>Promise<boolean>;
}
type LocationType='store'|'locker'|'box';
export default function StoreManagement({open,onOpenChange,stores,lockers,boxes,items=[],vesselName='',reorderLocation,saveStore,saveLocker,assignBox,createBox,deleteLocation,renameLocationBox}:{open:boolean;onOpenChange:(o:boolean)=>void;items?:StockItem[];vesselName?:string} & LocationHierarchy) {
 const [store,setStore]=useState(''); const [locker,setLocker]=useState('');
 const activeStore=stores.some(s=>s.id===store)?store:stores[0]?.id??'';
 const activeLocker=lockers.some(l=>l.id===locker&&l.store_id===activeStore)?locker:'';
 const [storeName,setStoreName]=useState('');const [lockerName,setLockerName]=useState('');const [boxName,setBoxName]=useState('');
 const [editing,setEditing]=useState<{type:LocationType;id:string;name:string}|null>(null);
 const [deleting,setDeleting]=useState<{type:LocationType;id:string;name:string}|null>(null);
 const [busy,setBusy]=useState(false);const [search,setSearch]=useState('');
 const [printing,setPrinting]=useState(false);
 const orderedStores=sortLocations(stores);
 const storeLockers=sortLocations(lockers.filter(l=>l.store_id===activeStore));
 const orderedBoxes=sortLocations(boxes);
 const lockerBoxes=orderedBoxes.filter(b=>b.store_id===activeStore&&b.locker_id===activeLocker);
 const sortButton=(type:LocationType,locations:{name:string;id?:string}[])=>reorderLocation&&<Button type="button" variant="outline" size="sm" aria-label={`Sort ${type==='box'?'boxes':type+'s'} A–Z`} disabled={busy||locations.length<2} onClick={()=>{const ordered=alphabetizeLocations(locations).map(l=>type==='box'?l.name:l.id!);void run(()=>reorderLocation(type,ordered[0],ordered),()=>toast.success('Locations sorted A–Z'));}} title={type==='box'?'Sort all boxes in the selected locker A–Z':type==='locker'?'Sort lockers in the selected store A–Z':'Sort stores A–Z'}><ArrowDownAZ className="mr-1.5 h-4 w-4"/>Sort A–Z</Button>;
 const move=async(type:LocationType,id:string,position:number,ids:string[])=>{if(reorderLocation)await run(()=>reorderLocation(type,id,moveLocation(ids,id,position)),()=>{});};
 const printAll=async()=>{const selected=stores.find(s=>s.id===activeStore);if(!selected||printing)return;setPrinting(true);try{await printLockerLabels(selected,storeLockers,vesselName);}catch(e){toast.error(e instanceof Error?e.message:'Unable to print locker labels.');}finally{setPrinting(false);}};
 const run=async(fn:()=>Promise<boolean>,done:()=>void)=>{if(busy)return;setBusy(true);try{if(await fn())done();}finally{setBusy(false);}};
 const rename=()=>{if(!editing)return;void run(()=>editing.type==='store'?saveStore(editing.name,editing.id):editing.type==='locker'?saveLocker(editing.name,activeStore,editing.id):renameLocationBox(editing.id,editing.name),()=>setEditing(null));};
 const row=(type:LocationType,id:string,name:string)=>{
  const siblings=type==='store'?orderedStores.map(s=>s.id):type==='locker'?storeLockers.map(l=>l.id):orderedBoxes.filter(b=>b.locker_id===boxes.find(x=>x.name===id)?.locker_id&&b.store_id===activeStore).map(b=>b.name);
  const position=siblings.indexOf(id)+1;
  const allowed=canDeleteLocation(type,id,stores,lockers,boxes,items);
  return <div className="flex min-w-0 flex-wrap items-center gap-1 py-2">
   {type==='locker'&&<Button size="icon" variant="ghost" title={`Print QR label for ${name}`} aria-label={`Print QR label for ${name}`} onClick={()=>{const l=lockers.find(x=>x.id===id);const s=stores.find(x=>x.id===l?.store_id);if(s&&l)void printLockerLabel(s,l,vesselName).catch(e=>toast.error(e.message));}}><QrCode className="h-4 w-4"/></Button>}
   {editing?.type===type&&editing.id===id?<form className="flex min-w-0 flex-1 gap-1" onSubmit={e=>{e.preventDefault();rename();}}><Input autoFocus aria-label={`New ${type} name`} value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})}/><Button size="icon" variant="ghost" aria-label="Save location name" title="Save name" disabled={busy||!editing.name.trim()}><Check className="h-4 w-4"/></Button><Button type="button" size="icon" variant="ghost" aria-label="Cancel rename" title="Cancel" onClick={()=>setEditing(null)}><X className="h-4 w-4"/></Button></form>:<><span className="min-w-[80px] flex-1 break-words font-medium">{name}</span><Button size="icon" variant="ghost" disabled={busy} title={`Rename ${type}`} aria-label={`Rename ${type} ${name}`} onClick={()=>setEditing({type,id,name})}><Pencil className="h-4 w-4"/></Button></>}
   {reorderLocation && <div className="flex shrink-0 items-center gap-0.5">
    <Button size="icon" variant="ghost" disabled={busy||position<=1} aria-label={`Move ${type} ${name} up`} title="Move up" onClick={()=>void move(type,id,position-1,siblings)}><ArrowUp className="h-4 w-4"/></Button>
    <Select value={String(position)} disabled={busy} onValueChange={v=>void move(type,id,Number(v),siblings)}><SelectTrigger className="w-[64px] px-2" aria-label={`Position for ${type} ${name}`} title="Choose position"><SelectValue/></SelectTrigger><SelectContent>{siblings.map((_,i)=><SelectItem key={i} value={String(i+1)}>{i+1}</SelectItem>)}</SelectContent></Select>
    <Button size="icon" variant="ghost" disabled={busy||position>=siblings.length} aria-label={`Move ${type} ${name} down`} title="Move down" onClick={()=>void move(type,id,position+1,siblings)}><ArrowDown className="h-4 w-4"/></Button>
   </div>}
   <Button variant="ghost" size="icon" className="text-destructive" disabled={busy||!allowed} title={allowed?`Delete ${type}`:type==='box'?'Move or delete its items first':type==='store'&&stores.length===1?'Keep at least one store':`Empty this ${type} first`} aria-label={`Delete ${type} ${name}`} onClick={()=>setDeleting({type,id,name})}><Trash2 className="h-4 w-4"/></Button>
  </div>;
 };
 return <><Dialog open={open} onOpenChange={o=>{if(!busy)onOpenChange(o);}}><DialogContent className="w-[calc(100vw-2rem)] md:max-w-[900px] max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Manage locations</DialogTitle></DialogHeader>
 <section className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Stores</h3>{sortButton('store',orderedStores)}</div><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(()=>saveStore(storeName),()=>setStoreName(''));}}><Input aria-label="Store name" placeholder="Store name" value={storeName} onChange={e=>setStoreName(e.target.value)}/><Button disabled={busy||!storeName.trim()}><Plus className="mr-1 h-4 w-4"/>Add store</Button></form><div className="divide-y divide-border">{orderedStores.map(s=><div key={s.id}>{row('store',s.id,s.name)}</div>)}</div></section>
 <section className="space-y-2 border-t border-border pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Lockers</h3><div className="flex flex-wrap gap-2">{sortButton('locker',storeLockers)}<Button type="button" variant="outline" size="sm" disabled={printing||!storeLockers.length} onClick={()=>void printAll()} title="Print a QR label for every locker in the selected store"><Printer className="mr-2 h-4 w-4"/>{printing?'Preparing labels…':'Print all labels'}</Button></div></div><Select value={activeStore} onValueChange={v=>{setStore(v);setLocker('');setEditing(null);}}><SelectTrigger aria-label="Manage location store"><SelectValue placeholder="Choose store"/></SelectTrigger><SelectContent>{orderedStores.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(()=>saveLocker(lockerName,activeStore),()=>setLockerName(''));}}><Input aria-label="Locker name" placeholder="Locker name" value={lockerName} onChange={e=>setLockerName(e.target.value)}/><Button disabled={busy||!activeStore||!lockerName.trim()}><Plus className="mr-1 h-4 w-4"/>Add locker</Button></form><div className="divide-y divide-border">{storeLockers.map(l=><div key={l.id}>{row('locker',l.id,l.name)}</div>)}</div></section>
 <section className="space-y-2 border-t border-border pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Boxes</h3>{sortButton('box',lockerBoxes)}</div><Select value={activeLocker} onValueChange={setLocker}><SelectTrigger aria-label="Manage location locker"><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent>{storeLockers.map(l=><SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(()=>createBox(boxName,activeStore,activeLocker),()=>setBoxName(''));}}><Input aria-label="Box name" placeholder="Box name" value={boxName} onChange={e=>setBoxName(e.target.value)}/><Button disabled={busy||!activeLocker||!boxName.trim()}><Plus className="mr-1 h-4 w-4"/>Add box</Button></form>
 <Input aria-label="Search box locations" placeholder="Search boxes…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="max-h-72 overflow-auto divide-y divide-border">{orderedBoxes.filter(b=>b.store_id===activeStore&&(!activeLocker||b.locker_id===activeLocker)&&b.name.toLowerCase().includes(search.toLowerCase())).map(b=><div key={b.name} className="space-y-1 pb-2">{row('box',b.name,b.name)}<Select value={b.locker_id??''} disabled={busy} onValueChange={v=>void run(()=>assignBox(b.name,v),()=>{})}><SelectTrigger aria-label={`Locker for ${b.name}`}><SelectValue placeholder="Choose locker"/></SelectTrigger><SelectContent>{lockers.map(l=><SelectItem key={l.id} value={l.id}>{stores.find(s=>s.id===l.store_id)?.name} · {l.name}</SelectItem>)}</SelectContent></Select></div>)}</div></section>
 </DialogContent></Dialog><Dialog open={!!deleting} onOpenChange={o=>{if(!o&&!busy)setDeleting(null);}}><DialogContent><DialogHeader><DialogTitle>Delete {deleting?.type}?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground break-words">“{deleting?.name}” will be permanently removed.</p><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={()=>{if(deleting)void run(()=>deleteLocation(deleting.type,deleting.id),()=>setDeleting(null));}}>Delete location</Button></DialogFooter></DialogContent></Dialog></>;
}
