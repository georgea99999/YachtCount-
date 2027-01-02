import type { UsageEntry } from '@/types/inventory';
import { printTypographyCss } from '@/lib/typography';

export interface MonthlyUsageRow { itemName: string; box: string; quantity: number }
const esc = (value: string | number) => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
export const formatReportMonth = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
};
export const monthlyReportSummary = (rows: MonthlyUsageRow[], activity: UsageEntry[]) => ({
  products: rows.length,
  units: rows.reduce((sum, row) => sum + row.quantity, 0),
  adjustments: activity.length,
});

export function buildMonthlyReportHtml(rows: MonthlyUsageRow[], activity: UsageEntry[], month: string, vesselName = '', now = new Date()) {
  const period = formatReportMonth(month);
  const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const stats = monthlyReportSummary(rows, activity);
  const orderedActivity = [...activity].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Monthly Usage Report – ${esc(period)}${vesselName ? ` – ${esc(vesselName)}` : ''}</title><style>
${printTypographyCss}
@page{size:A4;margin:10mm}*{box-sizing:border-box}
body{color:#152238;margin:0;padding:64px 24px 24px;font-size:10.5px}
.nav{position:fixed;top:0;left:0;right:0;background:#152238;color:#fff;padding:10px 20px;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:9}
.nav button{padding:7px 16px;border:0;border-radius:6px;font-weight:600;cursor:pointer;margin-left:8px;background:#5f8b9a;color:#fff}.nav .x{background:#e2e8f0;color:#152238}
.hd{border-bottom:3px solid #152238;padding-bottom:8px}
.brand{font-size:9px;letter-spacing:.18em;text-transform:uppercase;color:#5f8b9a;font-weight:700}
h1{margin:2px 0 0;font-size:18px}.sub{display:flex;justify-content:space-between;gap:12px;color:#5b6b7f;font-size:11px;margin-top:4px}.sub time{white-space:nowrap}
.stats{display:flex;gap:6px;margin:8px 0 10px}.st{flex:1;border:1px solid #dbe3ea;border-radius:4px;padding:5px 8px}
.st b{display:block;font-size:14px}.st span{font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;color:#5b6b7f}
table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}
th{background:#152238;color:#fff;font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;padding:6px 8px;text-align:left}
td{padding:5px 8px;border-bottom:1px solid #edf1f4;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid;page-break-inside:avoid}
.n{text-align:center;font-variant-numeric:tabular-nums}.q{font-weight:700}.m{color:#6b7a8c;margin-top:2px;font-size:9px}
a{display:inline-block;color:#477582;background:#edf4f6;border:1px solid #dbe6eb;border-radius:4px;padding:2px 5px;font-size:9px;text-decoration:none;overflow-wrap:anywhere;max-width:100%}
.ft{margin-top:12px;display:flex;justify-content:space-between;gap:12px;color:#6b7a8c;font-size:8.5px;border-top:1px solid #dbe3ea;padding-top:6px;break-inside:avoid}
@media screen and (max-width:480px){body{padding:78px 12px 16px}.nav{padding:8px 12px}.nav button{padding:7px 9px;margin-left:4px}.nav>b{font-size:11px} .nav{flex-wrap:wrap} .sub{flex-wrap:wrap}.st{padding:5px}.st span{font-size:7px}th{font-size:7px;padding:6px 4px;letter-spacing:.02em}.ft{flex-wrap:wrap}}
@media print{.nav{display:none}body{padding:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}

h2{font-size:13px;margin:18px 0 8px;break-after:avoid}.actor{display:inline-block;background:#edf4f6;border:1px solid #dbe6eb;border-radius:4px;padding:2px 5px;font-size:9px}.sub span{overflow-wrap:anywhere;min-width:0}.nav>b{font-size:11px}
</style></head><body>
<div class="nav"><b>Monthly Usage Report</b><div><button onclick="window.print()">Print / Save PDF</button><button class="x" onclick="window.close()">Close</button></div></div>
<div class="hd"><div class="brand">YachtCount · Deck Department</div><h1>Monthly Usage Report</h1><div class="m">${esc(period)}</div><div class="sub"><span>${esc(vesselName)}</span><time>Generated ${date}</time></div></div>
<div class="stats"><div class="st"><b>${stats.products}</b><span>Products used</span></div><div class="st"><b>${stats.units}</b><span>Net units used</span></div><div class="st"><b>${stats.adjustments}</b><span>Logged activity</span></div></div>
<table aria-label="Monthly usage"><colgroup><col style="width:54%"><col style="width:28%"><col style="width:18%"></colgroup><thead><tr><th>Product</th><th>Box / Shelf</th><th class="n">Units used</th></tr></thead><tbody>${rows.map(row => `<tr><td><b>${esc(row.itemName)}</b></td><td>${esc(row.box)}</td><td class="n q">${row.quantity}</td></tr>`).join('')}</tbody></table>
<p class="m">Usage totals are net of additions recorded during the report period.</p>
${orderedActivity.length ? `<h2>Crew activity</h2><table aria-label="Crew activity"><colgroup><col style="width:25%"><col style="width:38%"><col style="width:25%"><col style="width:12%"></colgroup><thead><tr><th>Date / Time</th><th>Product / Location</th><th>Crew member</th><th class="n">Change</th></tr></thead><tbody>${orderedActivity.map(entry => `<tr><td>${esc(new Date(entry.date).toLocaleString('en-GB'))}</td><td><b>${esc(entry.itemName)}</b><div class="m">${esc(entry.box)}</div></td><td><span class="actor">${esc(entry.actorUsername ?? 'Earlier activity')}</span></td><td class="n q">${entry.quantity > 0 ? `−${entry.quantity}` : `+${Math.abs(entry.quantity)}`}</td></tr>`).join('')}</tbody></table>` : ''}
<div class="ft"><span>YachtCount · Report period: ${esc(period)}</span><span>Verified by: ____________________ (Bosun / HOD)</span></div>
</body></html>`;
}
