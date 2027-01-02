import { useState } from 'react';
import { Download, BarChart3, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { UsageEntry } from '@/types/inventory';
import { buildMonthlyReportHtml, formatReportMonth, monthlyReportSummary, type MonthlyUsageRow } from '@/lib/monthlyReport';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface MonthlyReportProps {
  vesselName?: string;
  usageHistory?: UsageEntry[];
  availableMonths: string[];
  getMonthlyUsage: (month: string) => MonthlyUsageRow[];
}

const MonthlyReport = ({ vesselName = '', availableMonths, getMonthlyUsage, usageHistory = [] }: MonthlyReportProps) => {
  const [selectedMonth, setSelectedMonth] = useState('');
  const usageData = selectedMonth ? getMonthlyUsage(selectedMonth) : [];
  const activity = usageHistory.filter(entry => {
    const date = new Date(entry.date);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === selectedMonth;
  }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const stats = monthlyReportSummary(usageData, activity);
  const handleExport = () => {
    if (!selectedMonth || usageData.length === 0) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast.error('Allow pop-ups to open the report, then try again.'); return; }
    printWindow.document.write(buildMonthlyReportHtml(usageData, activity, selectedMonth, vesselName));
    printWindow.document.close();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <section aria-label="Monthly report controls" className="stock-control-panel m-4 shrink-0 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 className="h-5 w-5 shrink-0 text-accent" />Monthly Usage Report</h2>
            <p className="mt-1 text-xs text-muted-foreground">{vesselName || 'Vessel usage'} · Stock usage and recorded crew adjustments</p>
          </div>
          <Button variant="outline" onClick={handleExport} disabled={!selectedMonth || usageData.length === 0}><Download className="mr-2 h-4 w-4" />Export as PDF</Button>
        </div>
        <div className="grid grid-cols-3 gap-2 px-4 pb-4" aria-label="Monthly summary">
          {[['Products used', stats.products], ['Net units used', stats.units], ['Logged activity', stats.adjustments]].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-lg border border-border bg-background/70 px-3 py-2">
              <p className="text-xl font-semibold tabular-nums">{selectedMonth ? value : '—'}</p>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">{label}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t bg-muted/30 px-4 py-3">
          <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><CalendarDays className="h-4 w-4" />Report period</span>
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger aria-label="Report month" className="w-full bg-background sm:w-[220px]"><SelectValue placeholder="Select a month..." /></SelectTrigger>
            <SelectContent>{availableMonths.length ? availableMonths.map(month => <SelectItem key={month} value={month}>{formatReportMonth(month)}</SelectItem>) : <SelectItem value="none" disabled>No data available</SelectItem>}</SelectContent>
          </Select>
        </div>
      </section>
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {!selectedMonth || usageData.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center text-muted-foreground">
            <div className="mb-3 rounded-xl bg-muted p-3"><BarChart3 className="h-6 w-6" /></div>
            <p className="text-sm font-medium">{!selectedMonth ? 'Select a month to view usage data' : 'No products used in this month'}</p>
            <p className="mt-1 text-xs">{!selectedMonth ? 'Review stock usage and crew activity for a report period.' : 'Choose another report period to review recorded usage.'}</p>
          </div>
        ) : (
          <section aria-label="Monthly usage" className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"><h3 className="text-sm font-semibold">Stock usage</h3><span className="text-xs text-muted-foreground">{formatReportMonth(selectedMonth)}</span></div>
            <Table className="table-fixed">
              <TableHeader><TableRow className="bg-muted/50"><TableHead className="w-[50%]">Product</TableHead><TableHead className="w-[28%]">Box / Shelf</TableHead><TableHead className="w-[22%] text-right">Units used</TableHead></TableRow></TableHeader>
              <TableBody>{usageData.map((row, index) => <TableRow key={index}><TableCell className="break-words font-semibold">{row.itemName}</TableCell><TableCell className="break-words text-muted-foreground">{row.box}</TableCell><TableCell className="text-right font-semibold tabular-nums">{row.quantity}</TableCell></TableRow>)}</TableBody>
            </Table>
            <p className="border-t px-4 py-2 text-xs text-muted-foreground">Usage totals are net of additions recorded during the report period.</p>
          </section>
        )}
        {selectedMonth && activity.length > 0 && <section aria-label="Crew activity" className="mt-5 overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-3"><h3 className="text-sm font-semibold">Crew activity</h3><span className="text-xs text-muted-foreground">{activity.length} adjustments</span></div>
          <ul className="divide-y divide-border">{activity.map((entry, index) => <li key={`${entry.date}-${index}`} className="px-4 py-3 text-sm">
            <div className="flex items-start justify-between gap-3"><span className="min-w-0 break-words font-semibold">{entry.itemName}</span><span className="shrink-0 rounded-md border bg-muted/40 px-2 py-0.5 font-semibold tabular-nums">{entry.quantity > 0 ? `−${entry.quantity}` : `+${Math.abs(entry.quantity)}`}</span></div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"><span className="max-w-full break-words rounded-md border bg-accent/10 px-2 py-0.5 font-medium text-foreground">{entry.actorUsername ?? 'Earlier activity'}</span><span className="break-words">{entry.box}</span><time dateTime={entry.date}>{new Date(entry.date).toLocaleString('en-GB')}</time></div>
          </li>)}</ul>
        </section>}
      </div>
    </div>
  );
};
export default MonthlyReport;
