import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (text: string) => boolean;
}

export default function LockerScanner({ open, onOpenChange, onScan }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const scan = useRef(onScan);
  const close = useRef(onOpenChange);
  scan.current = onScan;
  close.current = onOpenChange;
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;
    let lastCode = '';
    const stop = () => { controls?.stop(); stream?.getTracks().forEach(track => track.stop()); };
    setError(''); setLink(''); setStatus('Starting camera…');
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unavailable');
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        if (cancelled) { stop(); return; }
        if (!video.current) { stop(); return; }
        controls = await new BrowserQRCodeReader().decodeFromStream(stream, video.current, (result, _error, decoder) => {
          if (cancelled || !result) return;
          const text = result.getText();
          if (text === lastCode) return;
          lastCode = text;
          if (scan.current(text)) { cancelled = true; decoder.stop(); stop(); close.current(false); }
          else setError('This is not an accessible YachtCount locker. Scan a label for your vessel.');
        });
        if (cancelled) stop();
        else setStatus('Point the camera at a locker QR label.');
      } catch (err) {
        stop();
        if (cancelled) return;
        setStatus('Camera unavailable');
        setError(err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera access was denied. Allow camera access in your browser settings, then try again.'
          : 'Could not start the camera. Try again, or paste the locker link below.');
      }
    };
    void start();
    return () => { cancelled = true; stop(); };
  }, [open, attempt]);

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Scan locker QR</DialogTitle><DialogDescription>Open a locker inside YachtCount. Camera images stay on this device.</DialogDescription></DialogHeader>
      <video ref={video} autoPlay muted playsInline aria-label="Locker QR camera" className="aspect-square w-full rounded-xl bg-muted object-cover" />
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Restart camera</Button>
      <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        if (onScan(link)) onOpenChange(false);
        else setError('This is not an accessible YachtCount locker. Use a label for your vessel.');
      }}>
        <Label htmlFor="locker-qr-link">Or paste a locker link</Label>
        <Input id="locker-qr-link" type="url" required value={link} onChange={event => setLink(event.target.value)} placeholder="https://yachtcount.lovable.app/…" />
        <Button type="submit" className="w-full" disabled={!link.trim()}>Open locker</Button>
      </form>
    </DialogContent>
  </Dialog>;
}