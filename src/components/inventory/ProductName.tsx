import { StockItem } from '@/types/inventory';

export default function ProductName({ item, badges = false }: { item: Pick<StockItem, 'name' | 'brand' | 'size'>; badges?: boolean }) {
  if (badges) return <span className="inline-flex max-w-full flex-col align-middle text-sm text-foreground">
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="min-w-0 break-words font-semibold [overflow-wrap:anywhere]">{item.name}</span>
      {item.brand && <span title="Brand" className="max-w-[50%] shrink-0 break-words rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-normal leading-tight text-muted-foreground [overflow-wrap:anywhere]">{item.brand}</span>}
    </span>
    {item.size && <span title="Size / Unit" className="mt-1 max-w-full self-start break-words rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-normal leading-tight text-muted-foreground [overflow-wrap:anywhere]">{item.size}</span>}
  </span>;
  return <span className="break-words text-sm text-foreground [overflow-wrap:anywhere]">
    <span className="font-bold">{item.name}</span>
    {(item.brand || item.size) && <span className="font-normal text-muted-foreground">{item.brand ? ` · ${item.brand}` : ''}{item.size ? ` (${item.size})` : ''}</span>}
  </span>;
}