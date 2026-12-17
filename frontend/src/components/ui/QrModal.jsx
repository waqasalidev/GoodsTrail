import { Modal } from './Modal';
import { Download } from 'lucide-react';

export function QrModal({ open, onClose, title, qrData }) {
  if (!qrData) return null;

  return (
    <Modal open={open} onClose={onClose} title={title || 'TraceFlow QR Code'} maxWidth="max-w-sm">
      <div className="flex flex-col items-center text-center">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <img src={qrData.qrDataUrl} alt="QR Code" className="w-48 h-48" />
        </div>
        <p className="text-xs font-mono text-slate-500 mt-3 break-all">{qrData.qrUrl}</p>
        <p className="text-xs text-slate-500 mt-1">
          Requires authenticated TraceFlow session to view details.
        </p>
        <a
          href={qrData.qrDataUrl}
          download={`traceflow-qr-${qrData.sku || qrData.batchNumber || 'code'}.png`}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 transition-colors"
        >
          <Download className="w-4 h-4" />
          Download PNG
        </a>
      </div>
    </Modal>
  );
}
