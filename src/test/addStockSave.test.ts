import { createElement, type PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useInventory } from '@/hooks/useInventory';

const queryWrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: PropsWithChildren) => createElement(QueryClientProvider, { client }, children);
};
const state = vi.hoisted(() => ({ insert: vi.fn(), error: null as null | { message: string } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'crew' } } }) },
  from: () => {
    let row: any;
    const builder: any = {
      select: () => builder, order: () => builder, range: () => builder, eq: () => builder, is: () => builder, limit: () => builder, maybeSingle: () => builder,
      insert: (value: any) => { row = value; state.insert(value); return builder; },
      single: async () => ({ data: state.error ? null : { ...row, id: 'new-item' }, error: state.error }),
      then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve),
    };
    return builder;
  },
  channel: () => { const c = { on: () => c, subscribe: () => c }; return c; }, removeChannel: vi.fn(),
} }));
beforeEach(() => { state.insert.mockClear(); state.error = null; localStorage.clear(); });
afterEach(cleanup);
it('stores the minimum threshold and reports success only after cloud confirmation', async () => {
  const { result } = renderHook(() => useInventory('vessel'), { wrapper: queryWrapper() });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  await act(async () => expect(await result.current.addStockItem('Brush', 4, 'A1', { minQuantity: 2 })).toBe(true));
  expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ name: 'Brush', quantity: 4, box: 'A1', min_quantity: 2 }));
  expect(result.current.stockItems).toEqual([expect.objectContaining({ id: 'new-item', minQuantity: 2 })]);
});
it('returns failure without adding a local item when cloud save fails', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { result } = renderHook(() => useInventory('vessel'), { wrapper: queryWrapper() });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  state.error = { message: 'Save denied' };
  await act(async () => expect(await result.current.addStockItem('Brush', 1, 'A1')).toBe(false));
  expect(result.current.stockItems).toEqual([]);
  log.mockRestore();
});
