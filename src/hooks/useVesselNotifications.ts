import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Notification } from '@/types/inventory';
import { supabase } from '@/integrations/supabase/client';

/** Stock changes are recorded by server triggers, never by client-supplied messages. */
export function useVesselNotifications(vesselId?: string) {
  const client = useQueryClient();
  const key = ['vessel-notifications', vesselId];
  const query = useQuery({
    queryKey: key,
    enabled: !!vesselId,
    gcTime: 0,
    refetchInterval: 30_000,
    queryFn: async (): Promise<Notification[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: cleared, error: clearError } = await supabase.from('notification_clears')
        .select('cleared_at').eq('user_id', user.id).maybeSingle();
      if (clearError) throw clearError;
      let request = supabase.from('vessel_notifications')
        .select('id,type,item_name,message,created_at,actor_username,deleted_item')
        .eq('vessel_id', vesselId).is('resolved_at', null);
      if (cleared?.cleared_at) request = request.gt('created_at', cleared.cleared_at);
      const { data, error } = await request.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []).map(row => ({
        id: row.id, type: row.type as Notification['type'], itemName: row.item_name,
        message: row.message, timestamp: row.created_at, actor: row.actor_username ?? undefined,
        deletedItemData: (row.deleted_item as Notification['deletedItemData']) ?? undefined,
      }));
    },
  });
  const queryRef = useRef(query);
  queryRef.current = query;
  const refreshNotifications = useCallback(async () => {
    if (vesselId) await queryRef.current.refetch();
  }, [vesselId]);

  useEffect(() => {
    if (!vesselId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Imports can add many products at once; collapse the events into one reload.
    const invalidate = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void client.invalidateQueries({ queryKey: ['vessel-notifications', vesselId] }); }, 100);
    };
    const channel = supabase.channel(`vessel-notifications-${vesselId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vessel_notifications', filter: `vessel_id=eq.${vesselId}` }, invalidate)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'vessel_notifications', filter: `vessel_id=eq.${vesselId}` }, invalidate)
      .subscribe(status => { if (status === 'SUBSCRIBED') invalidate(); });
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [vesselId, client]);

  const clear = useMutation({
    mutationFn: async (timestamp: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in to clear notifications');
      const { error } = await supabase.from('notification_clears')
        .upsert({ user_id: user.id, cleared_at: timestamp }, { onConflict: 'user_id' });
      if (error) throw error;
      await client.cancelQueries({ queryKey: key });
      // Preserve any new notices that arrived while the clear request was saving.
      client.setQueryData<Notification[]>(key, previous => (previous ?? []).filter(n => n.timestamp > timestamp));
      await client.invalidateQueries({ queryKey: key });
    },
    onError: () => { toast.error('Could not clear notifications. Please try again.'); },
  });
  const notifications = vesselId ? query.data ?? [] : [];
  const clearNotifications = async () => {
    const newest = notifications[0];
    if (!newest || clear.isPending) return;
    try { await clear.mutateAsync(newest.timestamp); } catch { /* Notice and draft list retained. */ }
  };

  return { notifications, refreshNotifications, clearNotifications, notificationsError: query.isError };
}
