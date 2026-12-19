import { useCallback, useEffect, useRef, useState } from 'react';
import { Notification } from '@/types/inventory';
import { supabase } from '@/integrations/supabase/client';

type Row = {
  id: string;
  type: string;
  item_name: string;
  message: string;
  created_at: string;
  actor_username: string | null;
  deleted_item: unknown;
};

const toNotification = (row: Row): Notification => ({
  id: row.id,
  type: row.type as Notification['type'],
  itemName: row.item_name,
  message: row.message,
  timestamp: row.created_at,
  actor: row.actor_username ?? undefined,
  deletedItemData: (row.deleted_item as Notification['deletedItemData']) ?? undefined,
});

const LIMIT = 50;

/**
 * Vessel-wide stock notifications. Every crew account on the vessel reads the same
 * list; clearing only moves this person's own "cleared up to" marker.
 */
export function useVesselNotifications(vesselId?: string) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const latest = useRef<Notification[]>([]);
  latest.current = notifications;
  // Bumped by every local change so a slower, older read cannot overwrite it.
  const version = useRef(0);

  const load = useCallback(async () => {
    if (!vesselId) { setNotifications([]); return; }
    const started = ++version.current;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: cleared } = await supabase
        .from('notification_clears').select('cleared_at').eq('user_id', user.id).maybeSingle();
      let query = supabase.from('vessel_notifications')
        .select('id,type,item_name,message,created_at,actor_username,deleted_item');
      if (cleared?.cleared_at) query = query.gt('created_at', cleared.cleared_at);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(LIMIT);
      if (error || !Array.isArray(data) || started !== version.current) return;
      setNotifications((data as Row[]).map(toNotification));
    } catch (error) {
      console.error('Unable to load notifications:', error);
    }
  }, [vesselId]);

  useEffect(() => {
    void load();
    if (!vesselId) return;
    const channel = supabase
      .channel(`vessel-notifications-${vesselId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vessel_notifications', filter: `vessel_id=eq.${vesselId}` }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [vesselId, load]);

  /** Records a notice for the whole vessel. Never throws: a failed notice must not fail the stock change. */
  const addNotification = useCallback(async (
    type: Notification['type'],
    itemName: string,
    message: string,
    deletedItemData?: Notification['deletedItemData'],
  ) => {
    try {
      const { data, error } = await supabase.from('vessel_notifications')
        .insert({ type, item_name: itemName.slice(0, 300), message: message.slice(0, 600), deleted_item: deletedItemData ?? null } as never)
        .select('id,type,item_name,message,created_at,actor_username,deleted_item')
        .single();
      if (error || !data || Array.isArray(data)) { if (error) console.error('Notification not shared:', error); return; }
      version.current++;
      const added = toNotification(data as Row);
      setNotifications(prev => [added, ...prev.filter(n => n.id !== added.id)].slice(0, LIMIT));
    } catch (error) {
      console.error('Notification not shared:', error);
    }
  }, []);

  /** Hides everything currently listed for this person only; other crew still see it. */
  const clearNotifications = useCallback(async () => {
    const newest = latest.current[0];
    if (!newest) return;
    version.current++;
    setNotifications([]);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase.from('notification_clears')
        .upsert({ user_id: user.id, cleared_at: newest.timestamp }, { onConflict: 'user_id' });
      if (error) console.error('Unable to clear notifications:', error);
    } catch (error) {
      console.error('Unable to clear notifications:', error);
    }
  }, []);

  /** Consumes deletion notices once the product is restored (Admins only on the server). */
  const removeNotifications = useCallback(async (notificationId?: string, itemId?: string) => {
    version.current++;
    setNotifications(prev => prev.filter(n =>
      n.id !== notificationId && (!itemId || n.deletedItemData?.itemId !== itemId)));
    try {
      if (notificationId) await supabase.from('vessel_notifications').delete().eq('id', notificationId);
      if (itemId) await supabase.from('vessel_notifications').delete().eq('deleted_item->>itemId', itemId);
    } catch (error) {
      console.error('Unable to remove notification:', error);
    }
  }, []);

  return { notifications, addNotification, clearNotifications, removeNotifications };
}
