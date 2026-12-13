import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LogIn, RefreshCw, Search, Package, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ProductName from '@/components/inventory/ProductName';
import { loadPublicLocker } from '@/lib/publicLocker';
import { stockMatchesSearch } from '@/lib/stockProduct';
import { isLowStock } from '@/lib/lowStock';

export default function PublicLockerView({ storeId, lockerId, onSignIn }: {
  storeId: string | null; lockerId: string | null; onSignIn: () => void;
}) {
  const [search, setSearch] = useState('');
  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['public-locker', storeId, lockerId],
    queryFn: () => loadPublicLocker(storeId, lockerId),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const boxes = data?.boxes.map(box => ({ ...box, items: box.items.filter(item => stockMatchesSearch({
    name: item.name, brand: item.brand ?? undefined, size: item.size ?? undefined,
  }, search)) })).filter(box => !search.trim() || box.items.length > 0) ?? [];

  return <div className="min-h-dvh bg-background text-foreground">
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4">
        <span className="text-xl font-bold">YachtCount</span>
        <Button variant="secondary" size="sm" onClick={onSignIn}><LogIn className="mr-2 h-4 w-4" />Crew sign in</Button>
      </div>
    </header>
    <main className="mx-auto max-w-4xl px-4 py-6">
      {isPending ? <p role="status" className="py-8 text-muted-foreground">Loading locker…</p> : error ?
        <div role="alert" className="space-y-4 py-8"><p>Unable to load this locker. Check your connection and try again.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div> : !data ?
        <div className="space-y-3 py-8"><LockKeyhole className="h-8 w-8 text-muted-foreground" /><h1 className="text-xl font-semibold">Locker unavailable</h1><p className="text-muted-foreground">This link is invalid or the locker is no longer available.</p></div> : <>
          <p className="break-words text-sm text-muted-foreground">{data.vessel_name} · {data.store_name}</p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <h1 className="min-w-0 break-words text-2xl font-bold">{data.locker_name}</h1>
            <Button variant="ghost" size="icon" aria-label="Refresh quantities" title="Refresh quantities" disabled={isFetching} onClick={() => refetch()}><RefreshCw className={`h-5 w-5 ${isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`} /></Button>
          </div>
          <div className="mb-5 mt-2 flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4" /><span>Read-only · {data.boxes.reduce((sum, box) => sum + box.items.length, 0)} products</span></div>
          <div className="relative mb-6"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search locker products" placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
          {boxes.length === 0 && <p className="py-6 text-muted-foreground">{search.trim() ? 'No matching products.' : 'No boxes in this locker yet.'}</p>}
          {boxes.map(box => <section key={box.id} className="mb-6">
            <h2 className="flex items-center gap-2 border-y border-border bg-secondary px-3 py-3 text-sm font-semibold text-secondary-foreground"><Package className="h-4 w-4 shrink-0" /><span className="break-words">{box.name}</span></h2>
            {box.items.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">No products in this box.</p>}
            {box.items.map(item => {
              const low = isLowStock({ quantity: item.quantity, minQuantity: item.min_quantity ?? undefined });
              return <div key={item.id} className="relative flex items-center justify-between gap-4 border-b border-border px-3 py-3">
                {(low || item.quantity === 0) && <span className={`absolute bottom-2 left-0 top-2 w-0.5 ${item.quantity === 0 ? 'bg-destructive' : 'bg-warning'}`} />}
                <div className="min-w-0"><ProductName item={{ name: item.name, brand: item.brand ?? undefined, size: item.size ?? undefined }} />
                  {item.quantity === 0 ? <span className="ml-2 text-xs font-semibold text-destructive">OUT</span> : low ? <span className="ml-2 text-xs font-medium text-warning">Low stock</span> : null}
                  {item.min_quantity !== null && <p className="mt-1 text-xs text-muted-foreground">Min stock: {item.min_quantity}</p>}
                </div>
                <div className="shrink-0 text-right"><span className="text-lg font-semibold tabular-nums">{item.quantity}</span><p className="text-xs text-muted-foreground">Quantity</p></div>
              </div>;
            })}
          </section>)}
        </>}
    </main>
  </div>;
}