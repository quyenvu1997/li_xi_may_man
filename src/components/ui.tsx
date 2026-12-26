'use client';
import QRCode from 'qrcode';
import { useEffect, useRef, type ReactNode } from 'react';
import { money, STATUS_LABEL, type Status } from '@/lib/shared';

export const Note = ({ value }: { value: number }) => <span className={`note v${value}`}>{money(value)}</span>;
export const StatusPill = ({ status }: { status: Status }) => <span className={`pill ${status}`}>{STATUS_LABEL[status]}</span>;

export function Bar({ value, total }: { value: number; total: number }) {
  return <div className="bar" aria-hidden><i style={{ transform: `scaleX(${total ? value / total : 0})` }} /></div>;
}

export function Dialog({ open, onClose, label, full, children }: {
  open: boolean; onClose: () => void; label: string; full?: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open) ref.current?.close();
  }, [open]);
  return (
    <dialog ref={ref} className={full ? 'full' : undefined} aria-label={label} onClose={onClose}>
      {open && children}
    </dialog>
  );
}

export function Qr({ text, label }: { text: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (text && ref.current) QRCode.toCanvas(ref.current, text, { width: 640, margin: 2, errorCorrectionLevel: 'M' });
  }, [text]);
  return <canvas ref={ref} className="qr" width={640} height={640} role="img" aria-label={label} />;
}
