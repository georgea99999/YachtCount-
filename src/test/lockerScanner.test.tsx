import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LockerScanner from '@/components/LockerScanner';

const decoder = vi.hoisted(() => ({ decode: vi.fn() }));
vi.mock('@zxing/browser', () => ({ BrowserQRCodeReader: class { decodeFromStream = decoder.decode; } }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('locker camera lifecycle', () => {
  it('stops decoding and all camera tracks when dismissed', async () => {
    const stopTrack = vi.fn(), stopDecoder = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) } });
    decoder.decode.mockResolvedValue({ stop: stopDecoder });
    const { unmount } = render(<LockerScanner open onOpenChange={vi.fn()} onScan={vi.fn()} />);
    await screen.findByText('Point the camera at a locker QR label.');
    unmount();
    expect(stopTrack).toHaveBeenCalled();
    expect(stopDecoder).toHaveBeenCalled();
  });
  it('stops a delayed camera grant after closing, without starting decoding', async () => {
    decoder.decode.mockClear();
    let grant: (stream: unknown) => void;
    const stop = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(() => new Promise(resolve => { grant = resolve; })) } });
    const { unmount } = render(<LockerScanner open onOpenChange={vi.fn()} onScan={vi.fn()} />);
    unmount();
    grant!({ getTracks: () => [{ stop }] });
    await waitFor(() => expect(stop).toHaveBeenCalled());
    expect(decoder.decode).not.toHaveBeenCalled();
  });
  it('shows denied permission and accepts a pasted link only after validation', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) } });
    const scan = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true), close = vi.fn();
    render(<LockerScanner open onOpenChange={close} onScan={scan} />);
    await screen.findByText(/Camera access was denied/);
    fireEvent.change(screen.getByLabelText('Or paste a locker link'), { target: { value: 'https://example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open locker' }));
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open locker' }));
    expect(close).toHaveBeenCalledWith(false);
  });
});