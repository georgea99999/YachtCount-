import { StockItem } from '@/types/inventory';

export default function ProductName({ item, badges = false }: { item: Pick<StockItem, 'name' | 'brand' | 'size'>; badges?: boolean }) {
  return <span className="break-words text-sm text-foreground [overflow-wrap:anywhere]">
    <span className="font-bold">{item.name}</span>
    {badges ? <>
      {item.brand && <span title="Brand" className="ml-1.5 inline-block max-w-full rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 align-middle text-[11px] font-medium leading-tight text-muted-foreground">{item.brand}</span>}
      {item.size && <span title="Size / Unit" className="ml-1.5 inline-block max-w-full rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 align-middle text-[11px] font-medium leading-tight text-muted-foreground">{item.size}</span>}
    </> : (item.brand || item.size) && <span className="font-normal text-muted-foreground">{item.brand ? ` · ${item.brand}` : ''}{item.size ? ` (${item.size})` : ''}</span>}
  </span>;
}