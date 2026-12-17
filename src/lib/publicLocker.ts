import { z } from 'zod';
import { sortLocations } from './inventoryStores';
import { supabase } from '@/integrations/supabase/client';

const itemSchema = z.object({
  id: z.string(), name: z.string(), brand: z.string().nullable(), size: z.string().nullable(),
  quantity: z.number(), min_quantity: z.number().nullable(),
});
const lockerSchema = z.object({
  vessel_name: z.string(), store_name: z.string(), locker_name: z.string(),
  boxes: z.array(z.object({ id: z.string(), name: z.string(), items: z.array(itemSchema) })),
});
export type PublicLocker = z.infer<typeof lockerSchema>;

export async function loadPublicLocker(storeId: string | null, lockerId: string | null): Promise<PublicLocker | null> {
  if (!z.string().uuid().safeParse(storeId).success || !z.string().uuid().safeParse(lockerId).success || !storeId || !lockerId) return null;
  const { data, error } = await supabase.rpc('public_locker_inventory', { p_store_id: storeId, p_locker_id: lockerId });
  if (error) throw new Error('Unable to load this locker. Please try again.');
  if (data === null) return null;
  const result = lockerSchema.parse(data);
  return { ...result, boxes: sortLocations(result.boxes.map(box => ({ ...box, name: box.name! }))) };
}