import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { InventoryBox, InventoryStore, InventoryLocker } from '@/lib/inventoryStores';
import { toast } from 'sonner';
export function useInventoryStores(vesselId?: string) {
  const [stores, setStores] = useState<InventoryStore[]>([]);
  const [boxes, setBoxes] = useState<InventoryBox[]>([]);
  const [lockers, setLockers] = useState<InventoryLocker[]>([]);
  const refresh = useCallback(async () => {
    if (!vesselId) { setStores([]); setBoxes([]); setLockers([]); return; }
    const { data, error } = await supabase.from('inventory_stores').select('id,name,sort_order').order('sort_order').order('name');
    if (error) { toast.error('Could not load stores'); return; }
    setStores(data ?? []);
    const allLockers: InventoryLocker[] = [];
    for (let offset=0; ; offset+=1000) {
      const result = await supabase.from('inventory_lockers').select('id,name,store_id,sort_order').order('id').range(offset,offset+999);
      if (result.error) { toast.error('Could not load lockers'); return; }
      allLockers.push(...(result.data ?? []));
      if ((result.data?.length ?? 0)<1000) break;
    }
    setLockers(allLockers.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true})));
    const all: InventoryBox[] = [];
    for (let offset=0; ; offset+=1000) {
      const result = await supabase.from('custom_boxes').select('name,store_id,locker_id').order('id').range(offset,offset+999);
      if (result.error) { toast.error('Could not load boxes'); return; }
      all.push(...(result.data ?? []));
      if ((result.data?.length ?? 0)<1000) break;
    }
    setBoxes(all);
  },[vesselId]);
  useEffect(() => { void refresh(); },[refresh]);
  // Refresh shared hierarchy on focus and periodically without accumulating subscriptions.
  useEffect(() => {
    const update = () => { void refresh(); };
    window.addEventListener('focus',update);
    const timer=window.setInterval(update,30000);
    return () => { window.removeEventListener('focus',update); window.clearInterval(timer); };
  },[refresh]);
  const saveStore = async (name: string, id?: string, sortOrder?: number) => {
    const value = name.trim();
    if (!value) return false;
    const result = id ? await supabase.from('inventory_stores').update({ name:value, ...(sortOrder !== undefined ? {sort_order:sortOrder}: {}) }).eq('id',id).select('id')
      : await supabase.from('inventory_stores').insert({ name:value,sort_order:stores.length });
    if (result.error) { toast.error(result.error.message); return false; }
    if (id && !result.data?.length) { toast.error('Only vessel Admins can edit stores'); return false; }
    await refresh(); return true;
  };
  const saveLocker = async (name:string,storeId:string,id?:string) => {
    if (!name.trim() || !storeId) return false;
    const result = id ? await supabase.from('inventory_lockers').update({name:name.trim()}).eq('id',id).select('id') : await supabase.from('inventory_lockers').insert({name:name.trim(),store_id:storeId}).select('id');
    if(result.error || !result.data?.length) { toast.error(result.error?.message ?? 'Only vessel Admins can edit lockers'); return false; }
    await refresh(); return true;
  };
  const assignBox = async (name:string, lockerId:string) => {
    const locker=lockers.find(l=>l.id===lockerId);
    if(!locker) { toast.error('Choose a locker'); return false; }
    const {error,data} = await supabase.from('custom_boxes').update({store_id:locker.store_id,locker_id:lockerId}).eq('name',name).select('id');
    if(!error && !data?.length) { toast.error('Box unavailable'); return false; }
    if(error) { toast.error(error.message); return false; }
    await refresh(); return true;
  };
  const createBox = async (name:string, storeId:string, lockerId?:string) => {
    if(!lockerId || !lockers.some(l=>l.id===lockerId && l.store_id===storeId)) { toast.error('Choose a locker in this store'); return false; }
    const { data:{user} } = await supabase.auth.getUser();
    const {error} = await supabase.from('custom_boxes').insert({name:name.trim(), store_id:storeId,locker_id:lockerId,user_id:user?.id});
    if(error) { toast.error(error.message); return false; }
    await refresh(); return true;
  };
  const deleteLocation = async (type:'store'|'locker'|'box',id:string) => {
    const result=type==='box' ? await supabase.rpc('delete_empty_box',{box_name:id}) : await supabase.rpc('delete_inventory_location',{location_type:type,location_id:id});
    if(result.error || !result.data) { toast.error(result.error?.message ?? 'Location unavailable'); return false; }
    await refresh(); return true;
  };
  const renameLocationBox = async (oldName:string,newName:string) => {
    const {error}=await supabase.rpc('rename_inventory_box',{old_name:oldName,new_name:newName});
    if(error) { toast.error(error.message); return false; }
    await refresh(); return true;
  };
  return { stores,lockers,boxes,refresh,saveStore,saveLocker,assignBox,createBox,deleteLocation,renameLocationBox };
}
