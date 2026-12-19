import { useState, useEffect, useCallback, useRef } from 'react';
import { StockItem, UsageEntry, Notification } from '@/types/inventory';
import { StockDetails, StockEdit, stockMatchesSearch } from '@/lib/stockProduct';
import { supabase } from '@/integrations/supabase/client';
import { useVesselNotifications } from '@/hooks/useVesselNotifications';

const loadAllStock = async () => {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from('stock_items').select('*').order('id').range(offset, offset + 999);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return { data: rows, error: null };
  }
};
const getUserId = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
};

export function useInventory(vesselId?: string) {
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [usageHistory, setUsageHistory] = useState<UsageEntry[]>([]);
  // Shared by every crew account on the vessel, so Admins see crew changes.
  const { notifications, addNotification, clearNotifications, removeNotifications } = useVesselNotifications(vesselId);
  const [deletedItems, setDeletedItems] = useState<{ item: StockItem; index: number }[]>([]);
  const pendingRestores = useRef(new Set<string>());
  const [customBoxes, setCustomBoxes] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBox, setSelectedBox] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const itemsRef = useRef(stockItems);
  itemsRef.current = stockItems;

  // Load data from Supabase on mount
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      // Notices used to live on each device; drop that copy now they are shared.
      localStorage.removeItem(`yachtCountNotifications:${vesselId ?? 'legacy'}`);
      
      // Load stock items
      const { data: stockData, error: stockError } = await loadAllStock();

      if (stockError) {
        console.error('Error loading stock items:', stockError);
        setStockItems([]);
      } else if (stockData && stockData.length > 0) {
        setStockItems(stockData.map(item => ({
          id: item.id,
          name: item.name,
          brand: item.brand ?? undefined,
          size: item.size ?? undefined,
          quantity: item.quantity,
          box: item.box,
          minQuantity: item.min_quantity ?? undefined,
        })));
      } else {
        // No data in DB — start with a clean slate
        setStockItems([]);
      }

      // Load usage history
      const { data: usageData, error: usageError } = await supabase
        .from('usage_history')
        .select('*')
        .order('recorded_at', { ascending: false });

      if (!usageError && usageData) {
        setUsageHistory(usageData.map(entry => ({
          date: entry.recorded_at,
          itemName: entry.item_name,
          box: entry.box,
          quantity: entry.quantity,
          actorUsername: entry.actor_username ?? undefined,
        })));
      }

      // Load custom boxes
      const { data: boxesData, error: boxesError } = await supabase
        .from('custom_boxes')
        .select('name');

      if (!boxesError && boxesData) {
        setCustomBoxes(boxesData.map(b => b.name));
      }

      setIsLoading(false);
    };

    loadData();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('stock-items-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'stock_items',
        },
        async () => {
          // Reload stock items on any change
          const { data } = await loadAllStock();
          
          if (data) {
            setStockItems(data.map(item => ({
              id: item.id,
              name: item.name,
          brand: item.brand ?? undefined,
          size: item.size ?? undefined,
              quantity: item.quantity,
              box: item.box,
              minQuantity: item.min_quantity ?? undefined,
            })));
          }
        }
      )
      .on('postgres_changes', {event:'*',schema:'public',table:'custom_boxes'}, () => {void loadData();})
      .on('postgres_changes', {event:'*',schema:'public',table:'usage_history'}, () => {void loadData();})
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [vesselId]);

  // Add custom box
  const addCustomBox = useCallback(async (boxName: string) => {
    if (customBoxes.includes(boxName)) return;
    
    const userId = await getUserId();
    const { error } = await supabase
      .from('custom_boxes')
      .insert({ name: boxName, user_id: userId });

    if (!error) {
      setCustomBoxes(prev => [...prev, boxName]);
    }
  }, [customBoxes]);

  const deleteBox = useCallback(async (boxName: string) => {
    if (stockItems.some(item => item.box === boxName)) {
      return { error: 'Move all items out of this box before deleting it.' };
    }
    const { data, error } = await supabase.rpc('delete_empty_box', { box_name: boxName });
    if (error) return { error: error.message };
    if (!data) return { error: 'This box no longer exists. Please refresh and try again.' };
    setCustomBoxes(prev => prev.filter(box => box !== boxName));
    setSelectedBox(prev => prev === boxName ? '' : prev);
    return { error: null };
  }, [stockItems]);

  // Add stock item
  const addStockItem = useCallback(async (name: string, quantity: number, box: string, details: StockDetails & { minQuantity?: number } = {}) => {
    if (!name.trim()) return false;

    // Find the max sort_order for items in the same box
    const boxItems = stockItems.filter(i => i.box === box);
    const maxSortOrder = boxItems.length > 0 
      ? Math.max(...stockItems.map((_, idx) => idx)) + 1 
      : stockItems.length;

    const userId = await getUserId();
    const { data, error } = await supabase
      .from('stock_items')
      .insert({
        name: name.trim(),
        brand: details.brand?.trim() || null,
        size: details.size?.trim() || null,
        min_quantity: details.minQuantity ?? null,
        quantity,
        box,
        sort_order: maxSortOrder,
        user_id: userId,
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding stock item:', error);
      return false;
    }

    if (data) {
      setStockItems(prev => {
        let insertIndex = prev.length;
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].box === box) {
            insertIndex = i + 1;
            break;
          }
        }
        const updated = [...prev];
        updated.splice(insertIndex, 0, {
          id: data.id,
          name: data.name,
          brand: data.brand ?? undefined,
          size: data.size ?? undefined,
          minQuantity: data.min_quantity ?? undefined,
          quantity: data.quantity,
          box: data.box,
        });
        return updated;
      });
      setDeletedItems([]);
      void addNotification('added', name.trim(), `Added "${name.trim()}" (${quantity}) to ${box}`);
    }
    return !!data;
  }, [stockItems, addNotification]);

  // Add multiple stock items at once (bulk entry)
  const addStockItems = useCallback(async (items: ({ name: string; quantity: number; box: string; minQuantity?: number } & StockDetails)[]) => {
    const valid = items.filter(i => i.name.trim() && i.box);
    if (valid.length === 0) return false;

    const userId = await getUserId();
    const baseOrder = stockItems.length;
    const { data, error } = await supabase
      .from('stock_items')
      .insert(valid.map((i, idx) => ({
        name: i.name.trim(),
        brand: i.brand?.trim() || null,
        size: i.size?.trim() || null,
        quantity: i.quantity,
        min_quantity: i.minQuantity ?? null,
        box: i.box,
        sort_order: baseOrder + idx,
        user_id: userId,
      })))
      .select();

    if (error) {
      console.error('Error bulk adding stock items:', error);
      return false;
    }

    if (data) {
      setStockItems(prev => [
        ...prev,
        ...data.map(item => ({
          id: item.id,
          name: item.name,
          brand: item.brand ?? undefined,
          size: item.size ?? undefined,
          quantity: item.quantity,
          box: item.box,
          minQuantity: item.min_quantity ?? undefined,
        })),
      ]);
      setDeletedItems([]);
      void addNotification('added', valid[0].name.trim(), `Added ${valid.length} items to inventory`);
      return true;
    }
    return false;
  }, [stockItems, addNotification]);

  const applyQuantity = useCallback(async (id: string, delta?: number, absolute?: number) => {
    const { data, error } = await supabase.rpc('adjust_stock', { item_id: id, delta, absolute_quantity: absolute });
    if (error) { console.error('Unable to save quantity:', error); return; }
    setStockItems(prev => prev.map(i => i.id === id ? {...i, quantity: data} : i));
    const {data:history} = await supabase.from('usage_history').select('*').order('recorded_at',{ascending:false});
    if(history) setUsageHistory(history.map(e=>({date:e.recorded_at,itemName:e.item_name,box:e.box,quantity:e.quantity,actorUsername:e.actor_username??undefined})));
  }, []);
  const updateStockQuantity = useCallback((id: string, change: number) => applyQuantity(id, change), [applyQuantity]);
  const updateStockQuantityDirect = useCallback((id: string, value: number) => applyQuantity(id, undefined, value), [applyQuantity]);

  // Edit stock item (name and box)
  const editStockItem = useCallback(async (id: string, updates: StockEdit) => {
    const { error } = await supabase
      .from('stock_items')
      .update({ name: updates.name, box: updates.box, ...(updates.brand !== undefined ? { brand: updates.brand.trim() || null } : {}), ...(updates.size !== undefined ? { size: updates.size.trim() || null } : {}) })
      .eq('id', id);

    if (error) {
      console.error('Error editing stock item:', error);
      throw error;
    }

    const before = itemsRef.current.find(i => i.id === id);
    setStockItems(prev =>
      prev.map(i => (i.id === id ? { ...i, ...updates } : i))
    );
    void addNotification('updated', updates.name, before && before.box !== updates.box
      ? `Moved "${updates.name}" from ${before.box} to ${updates.box}`
      : `Updated "${updates.name}" in ${updates.box}`);
  }, [addNotification]);

  // Delete stock item
  const deleteStockItem = useCallback(async (id: string) => {
    const itemIndex = stockItems.findIndex(i => i.id === id);
    if (itemIndex === -1) return;

    const deletedItem = stockItems[itemIndex];

    const { data: removed, error } = await supabase
      .from('stock_items')
      .delete()
      .eq('id', id)
      .select('id');

    if (error || !removed?.length) {
      console.error('Error deleting stock item:', error);
      return;
    }

    setDeletedItems([{ item: deletedItem, index: itemIndex }]);
    setStockItems(prev => prev.filter(i => i.id !== id));
    await addNotification('deleted', deletedItem.name, `Removed "${deletedItem.name}" from ${deletedItem.box}`, {
      itemId: deletedItem.id,
      name: deletedItem.name,
      brand: deletedItem.brand,
      size: deletedItem.size,
      quantity: deletedItem.quantity,
      box: deletedItem.box,
      minQuantity: deletedItem.minQuantity,
      originalIndex: itemIndex,
    });
  }, [stockItems, addNotification]);

  // Restore through one shared, single-flight path. Reusing the original id makes a
  // repeated restore harmless and keeps future edits/deletes tied to the same row.
  const restoreStockItem = useCallback(async (
    item: Omit<StockItem, 'id'> & { id?: string },
    originalIndex: number,
    notificationId?: string,
  ) => {
    const restoreKey = item.id ?? `legacy-notification:${notificationId}`;
    if (pendingRestores.current.has(restoreKey)) return;
    pendingRestores.current.add(restoreKey);

    try {
      const userId = await getUserId();
      const { data, error } = await supabase
        .from('stock_items')
        .insert({
          ...(item.id ? { id: item.id } : {}),
          name: item.name,
          quantity: item.quantity,
          box: item.box,
          brand: item.brand ?? null,
          size: item.size ?? null,
          min_quantity: item.minQuantity ?? null,
          sort_order: originalIndex,
          user_id: userId,
        })
        .select()
        .single();

      // Another restore may have reinserted this original id already. That is a
      // successful recovery, not a reason to create a second product.
      const alreadyRestored = error?.code === '23505' && Boolean(item.id);
      if (error && !alreadyRestored) {
        console.error('Error restoring item:', error);
        return;
      }

      if (data) {
        setStockItems(prev => {
          if (prev.some(existing => existing.id === data.id)) return prev;
          const updated = [...prev];
          const insertIndex = Math.min(originalIndex, updated.length);
          updated.splice(insertIndex, 0, {
            id: data.id,
            name: data.name,
          brand: data.brand ?? undefined,
          size: data.size ?? undefined,
            quantity: data.quantity,
            box: data.box,
            minQuantity: data.min_quantity ?? undefined,
          });
          return updated;
        });
      }

      if (item.id) {
        setDeletedItems(prev => prev.filter(entry => entry.item.id !== item.id));
      } else {
        setDeletedItems([]);
      }

      // Consume every deletion notice for this product, including the notice
      // left behind by the corner Undo button.
      await removeNotifications(notificationId, item.id);

      if (data && notificationId !== undefined) {
        await addNotification('added', item.name, `Restored "${item.name}" to ${item.box}`);
      }
    } finally {
      pendingRestores.current.delete(restoreKey);
    }
  }, [addNotification, removeNotifications]);

  // Undo delete - restore item
  const undoDelete = useCallback(async () => {
    if (deletedItems.length === 0) return;
    const restored = deletedItems[0];
    await restoreStockItem(restored.item, restored.index);
  }, [deletedItems, restoreStockItem]);

  // Filter items - exact word matching
  const filteredItems = stockItems.filter(item => {
    const matchesBox = !selectedBox || selectedBox === 'all' || item.box === selectedBox;

    if (!searchTerm.trim()) {
      return matchesBox;
    }

    const matchesSearch = stockMatchesSearch(item, searchTerm);

    return matchesSearch && matchesBox;
  });

  // Stats
  const totalItems = stockItems.length;
  const totalQuantity = stockItems.reduce((sum, item) => sum + item.quantity, 0);

  // Get unique months from usage history
  const availableMonths = Array.from(
    new Set(
      usageHistory.map(entry => {
        const d = new Date(entry.date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      })
    )
  ).sort().reverse();

  // Get usage for a specific month
  const getMonthlyUsage = useCallback((monthKey: string) => {
    const [year, month] = monthKey.split('-');
    const monthNum = parseInt(month) - 1;

    const monthly = usageHistory.filter(entry => {
      const d = new Date(entry.date);
      return d.getFullYear() === parseInt(year) && d.getMonth() === monthNum;
    });

    const aggregated: Record<string, { itemName: string; box: string; quantity: number }> = {};
    monthly.forEach(entry => {
      const key = `${entry.itemName}|${entry.box}`;
      if (!aggregated[key]) {
        aggregated[key] = { itemName: entry.itemName, box: entry.box, quantity: 0 };
      }
      aggregated[key].quantity += entry.quantity;
    });

    return Object.values(aggregated).sort((a, b) => b.quantity - a.quantity);
  }, [usageHistory]);

  // Rename a box across all items and tables
  const renameBox = useCallback(async (oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) return;

    const { error } = await supabase.rpc('rename_inventory_box', { old_name: oldName, new_name: newName.trim() });
    if (error) { throw error; }
    setCustomBoxes(prev => prev.map(b => b === oldName ? newName.trim() : b));

    // Update local state
    setStockItems(prev => prev.map(i => i.box === oldName ? { ...i, box: newName } : i));
    setUsageHistory(prev => prev.map(e => e.box === oldName ? { ...e, box: newName } : e));
    void addNotification('updated', oldName, `Renamed "${oldName}" to "${newName}"`);
  }, [customBoxes, addNotification]);

  // Restore a deleted item from notification data
  const restoreFromNotification = useCallback(async (notificationId: string) => {
    const notif = notifications.find(n => n.id === notificationId);
    if (!notif?.deletedItemData) return;

    const { itemId, name, quantity, box, brand, size, minQuantity, originalIndex } = notif.deletedItemData;
    await restoreStockItem(
      { id: itemId, name, quantity, box, brand, size, minQuantity },
      originalIndex,
      notificationId,
    );
  }, [notifications, restoreStockItem]);

  return {
    stockItems,
    filteredItems,
    usageHistory,
    notifications,
    deletedItems,
    customBoxes,
    searchTerm,
    setSearchTerm,
    selectedBox,
    setSelectedBox,
    totalItems,
    totalQuantity,
    availableMonths,
    addStockItem,
    addStockItems,
    updateStockQuantity,
    updateStockQuantityDirect,
    editStockItem,
    deleteStockItem,
    undoDelete,
    getMonthlyUsage,
    clearNotifications,
    addCustomBox,
    deleteBox,
    renameBox,
    restoreFromNotification,
    isLoading,
  };
}
