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