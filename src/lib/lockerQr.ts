import QRCode from 'qrcode';
import { InventoryLocker, InventoryStore } from './inventoryStores';

export const lockerLink = (storeId: string, lockerId: string) => {
  const url = new URL('https://yachtcount.lovable.app/');
  url.searchParams.set('store', storeId);
  url.searchParams.set('locker', lockerId);
  return url.href;
};

export function resolveLockerLink(params: URLSearchParams, stores: InventoryStore[], lockers: InventoryLocker[]) {
  const locker = lockers.find(l => l.id === params.get('locker') && l.store_id === params.get('store'));
  return locker && stores.some(s => s.id === locker.store_id) ? { store: locker.store_id, locker: locker.id } : null;
}

const esc = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c] ?? c));
export async function lockerLabelHtml(store: InventoryStore, locker: InventoryLocker, vesselName: string) {
  const qr = await QRCode.toString(lockerLink(store.id, locker.id), { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(store.name)} - ${esc(locker.name)} QR label</title></head><body><article class="locker-label"><h1>YachtCount</h1><p>${esc(vesselName)}</p><h2>${esc(store.name)}</h2><h3>${esc(locker.name)}</h3>${qr}<p>Scan for live locker inventory</p><small>Crew sign-in required to edit</small></article></body></html>`;
}

export async function printLockerLabel(store: InventoryStore, locker: InventoryLocker, vesselName: string) {
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Allow pop-ups to print the QR label.');
  try {
    const html = await lockerLabelHtml(store, locker, vesselName);
    popup.document.write(html);
    popup.document.close();
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => popup.document.head.appendChild(node.cloneNode(true)));
    popup.document.fonts.ready.then(() => { popup.focus(); popup.print(); });
  } catch (error) { popup.close(); throw error; }
}

export function lockersForLabelSheet(store: InventoryStore, lockers: InventoryLocker[]) {
  return lockers.filter(locker => locker.store_id === store.id)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
}

export async function lockerLabelSheetHtml(store: InventoryStore, lockers: InventoryLocker[], vesselName: string) {
  const selected = lockersForLabelSheet(store, lockers);
  if (!selected.length) throw new Error('This store has no lockers to print.');
  const labels = await Promise.all(selected.map(async locker => {
    const qr = await QRCode.toString(lockerLink(store.id, locker.id), { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
    return `<article class="qr-label"><h1>YachtCount</h1><p>${esc(vesselName)}</p><h2>${esc(store.name)}</h2><h3>${esc(locker.name)}</h3>${qr}<p>Scan for live locker inventory</p><small>Crew sign-in required to edit</small></article>`;
  }));
  const pages: string[] = [];
  for (let index = 0; index < labels.length; index += 4) {
    pages.push(`<section class="qr-sheet">${labels.slice(index, index + 4).join('')}</section>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(store.name)} - Locker QR labels</title><style>
    * { box-sizing: border-box; } body { margin: 0; background: #eef0f3; color: #152238; font-family: Arial, sans-serif; }
    .print-tools { padding: 16px; text-align: center; } .print-tools button { padding: 12px 24px; cursor: pointer; font: inherit; }
    .qr-sheet { width: 186mm; margin: 10mm auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6mm; }
    .qr-label { height: 126mm; padding: 5mm; background: white; border: 1px dashed #9ba5b4; text-align: center; break-inside: avoid; overflow-wrap: anywhere; }
    h1 { font-size: 17px; margin: 0 0 2mm; } h2 { font-size: 16px; margin: 3mm 0 1mm; } h3 { font-size: 22px; margin: 0; }
    p { font-size: 12px; margin: 1mm 0; } small { font-size: 10px; color: #526174; }
    svg { display: block; width: 54mm; height: 54mm; margin: 2mm auto; max-width: 100%; }
    @page { size: A4 portrait; margin: 12mm; }
    @media print { body { background: white; } .print-tools { display: none; } .qr-sheet { margin: 0; break-after: page; } .qr-sheet:last-child { break-after: auto; } .qr-label { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
    @media screen and (max-width: 720px) { .qr-sheet { width: calc(100% - 24px); grid-template-columns: 1fr; } .qr-label { width: 90mm; max-width: 100%; justify-self: center; } }
  </style></head><body><div class="print-tools"><button onclick="window.print()">Print labels</button><p>Print on A4 at 100% scale. Cut along the dotted borders.</p></div>${pages.join('')}</body></html>`;
}

export async function printLockerLabels(store: InventoryStore, lockers: InventoryLocker[], vesselName: string) {
  if (!lockersForLabelSheet(store, lockers).length) throw new Error('This store has no lockers to print.');
  // Open before generating QR codes so Safari retains the click's user activation.
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Allow pop-ups to print the locker labels.');
  try {
    popup.document.write(await lockerLabelSheetHtml(store, lockers, vesselName));
    popup.document.close();
    await popup.document.fonts.ready;
    popup.focus();
    popup.print();
  } catch (error) { popup.close(); throw error; }
}