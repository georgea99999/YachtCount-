import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MonthlyReport from '@/components/reports/MonthlyReport';
import { buildMonthlyReportHtml, monthlyReportSummary } from '@/lib/monthlyReport';
const rows = [{ itemName: 'Cleaner', box: 'A1', quantity: 5 }, { itemName: 'Wax', box: 'A2', quantity: -2 }];
const activity = [{ itemName: 'Cleaner', box: 'A1', quantity: 5, date: '2026-12-02T12:00:00Z', actorUsername: 'George' }, { itemName: 'Wax', box: 'A2', quantity: -2, date: '2026-12-01T12:00:00Z', actorUsername: 'Sam' }];
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('Monthly report', () => {
  it('retains net usage and counts every recorded adjustment', () => {
    expect(monthlyReportSummary(rows, activity)).toEqual({ products: 2, units: 3, adjustments: 2 });
    expect(monthlyReportSummary([], [])).toEqual({ products: 0, units: 0, adjustments: 0 });
  });
  it('preserves quantities, chronologically orders activity and displays stock change direction', () => {
    const doc = new DOMParser().parseFromString(buildMonthlyReportHtml(rows, activity, '2026-12', 'M/Y Luna'), 'text/html');
    expect([...doc.querySelectorAll('table[aria-label="Monthly usage"] tbody tr')].map(row => row.lastElementChild?.textContent)).toEqual(['5', '-2']);
    const audit = [...doc.querySelectorAll('table[aria-label="Crew activity"] tbody tr')];
    expect(audit[0].textContent).toContain('Sam+2');
    expect(audit[1].textContent).toContain('George−5');
    expect(doc.querySelector('.sub span')?.textContent).toBe('M/Y Luna');
    expect(doc.querySelector('.ft')?.textContent).toContain('December 2026');
  });
  it('escapes vessel, product, location and crew text in exported HTML', () => {
    const unsafe = '<img src=x onerror=alert(1)>';
    const doc = new DOMParser().parseFromString(buildMonthlyReportHtml([{ ...rows[0], itemName: unsafe, box: unsafe }], [{ ...activity[0], actorUsername: unsafe }], '2026-12', unsafe), 'text/html');
    expect(doc.querySelector('img,script')).toBeNull();
    expect(doc.querySelector('td b')?.textContent).toBe(unsafe);
    expect(doc.querySelector('.actor')?.textContent).toBe(unsafe);
  });
  it('exports only the selected period with vessel identity from the screen', () => {
    const write = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: { write, close: vi.fn() } } as unknown as Window);
    render(<MonthlyReport vesselName="M/Y Luna" availableMonths={['2026-12']} getMonthlyUsage={() => rows} usageHistory={[...activity, { ...activity[0], date: '2026-11-01T12:00:00Z', actorUsername: 'Not this month' }]} />);
    expect(screen.getByRole('button', { name: 'Export as PDF' })).toBeDisabled();
    Element.prototype.scrollIntoView = vi.fn();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Report month' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: 'December 2026' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export as PDF' }));
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0][0]).toContain('M/Y Luna');
    expect(write.mock.calls[0][0]).not.toContain('Not this month');
  });
});
