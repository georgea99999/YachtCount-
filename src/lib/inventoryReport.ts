import { StockItem } from '@/types/inventory';
import { sortInventoryItems, sortBoxNames } from '@/lib/inventorySort';
import { isLowStock } from '@/lib/lowStock';
import { InventoryLocker, InventoryBox } from '@/lib/inventoryStores';

const esc = (s: string | number) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));

export function buildInventoryReportHtml(items: StockItem[], storeName = '', vesselName = '', now = new Date(), lockers:InventoryLocker[]=[], boxes:InventoryBox[]=[]) {
  const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const groups: Record<string, StockItem[]> = {};
  items.forEach(i => { (groups[i.box] ||= []).push(i); });
  const units = items.reduce((s, i) => s + i.quantity, 0);
  const low = items.filter(i => i.quantity > 0 && isLowStock(i)).length;
  const out = items.filter(i => i.quantity === 0).length;
  const lockerName=(box:string)=>lockers.find(l=>l.id===boxes.find(b=>b.name===box)?.locker_id)?.name??'';
  const ordered=sortBoxNames(Object.keys(groups)).sort((a,b)=>lockerName(a).localeCompare(lockerName(b),'en',{numeric:true})||a.localeCompare(b,'en',{numeric:true}));
  const body = ordered.map((box,index) => {
    const list = sortInventoryItems(groups[box]);
    const rows = list.map(i => {
      const cls = i.quantity === 0 ? 'out' : isLowStock(i) ? 'low' : '';
      const meta = [i.brand, i.size].filter(Boolean).map(v => esc(v ?? '')).join(' · ');
      return `<tr class="${cls}"><td class="p"><b>${esc(i.name)}</b>${meta ? ` <span class="m">${meta}</span>` : ''}${i.quantity === 0 ? ' <span class="tag">OUT</span>' : ''}</td><td class="n mn">${i.minQuantity ?? '–'}</td><td class="n q">${i.quantity}</td></tr>`;
    }).join('');
    return `<tbody class="grp">${lockerName(box)&&(index===0||lockerName(ordered[index-1])!==lockerName(box))?`<tr class="box"><td colspan="3">${esc(lockerName(box))}</td></tr>`:''}<tr class="box"><td colspan="3">${esc(box)}<span>${list.length} item${list.length === 1 ? '' : 's'}</span></td></tr>${rows}</tbody>`;
  }).join('');
  const title = `Stock Take${storeName ? ' – ' + esc(storeName) : ''}`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>
@page{size:A4;margin:10mm}*{box-sizing:border-box}
body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;color:#152238;margin:0;padding:64px 24px 24px;font-size:10.5px}
.nav{position:fixed;top:0;left:0;right:0;background:#152238;color:#fff;padding:10px 20px;display:flex;justify-content:space-between;align-items:center;z-index:9}
.nav button{padding:7px 16px;border:0;border-radius:6px;font-weight:600;cursor:pointer;margin-left:8px;background:#5f8b9a;color:#fff}.nav .x{background:#e2e8f0;color:#152238}
.hd{border-bottom:3px solid #152238;padding-bottom:8px}
.brand{font-size:9px;letter-spacing:.18em;text-transform:uppercase;color:#5f8b9a;font-weight:700}
h1{margin:2px 0 0;font-size:18px}.sub{color:#5b6b7f;font-size:11px;margin-top:2px}.rt{text-align:right;color:#5b6b7f;font-size:10px}
.stats{display:flex;gap:6px;margin:8px 0 10px}.st{flex:1;border:1px solid #dbe3ea;border-radius:4px;padding:5px 8px}
.st b{display:block;font-size:14px}.st span{font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;color:#5b6b7f}.st.w b{color:#c77a12}.st.r b{color:#c0392b}
table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}
th{background:#152238;color:#fff;font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;padding:6px 8px;text-align:left}
th.n,td.n{text-align:center;width:78px;font-variant-numeric:tabular-nums}th.c,td.c{width:96px;text-align:center}
td{padding:4px 8px;border-bottom:1px solid #edf1f4;vertical-align:top}tr{page-break-inside:avoid}
td.c span{display:inline-block;width:60px;border-bottom:1px solid #9aa8b5;height:11px}td.n.mn{color:#6b7a8c}.q{font-weight:700}.m{color:#6b7a8c}
tr.box td{background:#e8f0f3;color:#152238;font-weight:700;font-size:10px;padding:4px 6px;border-bottom:1px solid #5f8b9a;border-left:3px solid #5f8b9a;text-transform:uppercase;letter-spacing:.04em}
tr.box td span{float:right;font-weight:500;text-transform:none;color:#5b6b7f;letter-spacing:0}
tr.low td.p{box-shadow:inset 3px 0 #e8962e}tr.out td.p{box-shadow:inset 3px 0 #c0392b}tr.out td{color:#8a96a3}
.tag{background:#c0392b;color:#fff;border-radius:8px;padding:0 4px;font-size:7.5px;font-weight:700}
.ft{margin-top:10px;display:flex;justify-content:space-between;color:#8a96a3;font-size:8.5px;border-top:1px solid #dbe3ea;padding-top:5px}
@media print{.nav{display:none}body{padding:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="nav"><b>Stock Take Report</b><div><button onclick="window.print()">Print / Save PDF</button><button class="x" onclick="window.close()">Close</button></div></div>
<div class="hd"><div><div class="brand">YachtCount · Inventory</div><h1>${storeName ? esc(storeName) : 'Stock Take'}</h1></div>
<div class="sub" style="display:flex;justify-content:space-between;margin-top:4px"><span>${esc(vesselName)}</span><span>${date}</span></div></div>
<div class="stats"><div class="st"><b>${items.length}</b><span>Line items</span></div><div class="st"><b>${units}</b><span>Total units</span></div><div class="st"><b>${Object.keys(groups).length}</b><span>Boxes</span></div><div class="st w"><b>${low}</b><span>Low stock</span></div><div class="st r"><b>${out}</b><span>Out of stock</span></div></div>
<table><thead><tr><th>Product</th><th class="n">Min stock</th><th class="n">Quantity</th></tr></thead>${body}</table>
<div class="ft"><span>YachtCount</span><span>Checked by: ____________________</span></div>
</body></html>`;
}
