import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeckOrderList from '@/components/deckorder/DeckOrderList';
import { buildDeckOrderReportHtml } from '@/lib/deckOrderReport';

const item = { id: 1, productName: 'Deck cleaner', quantity: '3', colour: 'Clear', size: '500ml', link: 'supplier.example/products/cleaner?size=500&colour=clear' };
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Deck Order report', () => {
  it('keeps full supplier destinations behind readable domains and rejects unsafe protocols', () => {
    const doc = new DOMParser().parseFromString(buildDeckOrderReportHtml([item, { ...item, id: 2, link: 'javascript:alert(1)' }]), 'text/html');
    const links = doc.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe('supplier.example ↗');
    expect(links[0].getAttribute('href')).toBe(`https://${item.link}`);
  });

  it('renders user-entered text as text rather than report markup', () => {
    const doc = new DOMParser().parseFromString(buildDeckOrderReportHtml([{ ...item, productName: '<img src=x onerror=alert(1)>', colour: '<script>bad</script>' }], 'M/Y <Luna>'), 'text/html');
    expect(doc.querySelector('img,script')).toBeNull();
    expect(doc.querySelector('td b')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(doc.querySelector('.sub span')?.textContent).toBe('M/Y <Luna>');
  });

  it('opens the report from the real export control with the supplied vessel', () => {
    const write = vi.fn();
    const close = vi.fn();
    const open = vi.spyOn(window, 'open').mockReturnValue({ document: { write, close } } as unknown as Window);
    render(<DeckOrderList vesselName="M/Y Luna" items={[item]} onAddItem={vi.fn()} onUpdateItem={vi.fn()} onDeleteItem={vi.fn()} onClearAll={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Export as PDF' }));
    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(write).toHaveBeenCalledWith(buildDeckOrderReportHtml([item], 'M/Y Luna'));
    expect(close).toHaveBeenCalledOnce();
  });
});