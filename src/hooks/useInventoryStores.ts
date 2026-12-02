import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { InventoryBox, InventoryStore } from '@/lib/inventoryStores';
import { toast } from 'sonner';
export function useInventoryStores(vesselId?: string) {
  const [stores, setStores] = useState<InventoryStore[]>([]);
  const [boxes, setBoxes] = useState<InventoryBox[]>([]);
  const refresh = useCallback(async () => {
    if (!vesselId) return;
    const { data, error } = await supabase.from('inventory_stores').select('id,name,sort_order').order('sort_order').order('name');
    if (error) { toast.error('Could not load stores'); return; }
    setStores(data ?? []);
    const all: InventoryBox[] = [];
    for (let offset=0; ; offset+=1000) {
      const result = await supabase.from('custom_boxes').select('name,store_id').order('name').range(offset,offset+999);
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
  const assignBox = async (name:string, storeId:string) => {
    const {error} = await supabase.from('custom_boxes').update({store_id:storeId || null}).eq('name',name);
    if(error) { toast.error(error.message); return false; }
    await refresh(); return true;
  };
  const createBox = async (name:string, storeId:string) => {
    const { data:{user} } = await supabase.auth.getUser();
    const {error} = await supabase.from('custom_boxes').insert({name:name.trim(), store_id:storeId || null,user_id:user?.id});
    if(error) { toast.error(error.message); return false; }
    await refresh(); return true;
  };
  return { stores,boxes,refresh,saveStore,assignBox,createBox };
}
