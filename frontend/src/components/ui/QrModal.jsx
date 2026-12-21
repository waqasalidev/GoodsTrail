import { Modal } from './Modal';
import { Download, Printer } from 'lucide-react';
import { Button } from './Button';

export function QrModal({ open, onClose, title, qrData }) {
  if (!qrData) return null;

  return (
    <Modal open={open} onClose={onClose} title={title || 'GoodsTrail QR Label'} maxWidth="max-w-sm">
      <div className="flex flex-col items-center text-center">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <img src={qrData.qrDataUrl} alt="QR Code" className="w-48 h-48" />
          {qrData.label && (
            <div className="mt-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-900">{qrData.label.title}</p>
              <p className="text-[11px] font-mono text-slate-500">{qrData.label.subtitle}</p>
            </div>
          )}
        </div>
        <p className="text-xs font-mono text-slate-500 mt-3 break-all">
          {qrData.qrPayload || qrData.qrUrl}
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Requires authenticated GoodsTrail session to resolve.
        </p>
        <div className="mt-4 flex items-center gap-2">
          <a
            href={qrData.qrDataUrl}
            download={`goodstrail-qr-${qrData.sku || qrData.batchNumber || 'label'}.png`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </a>
          <Button variant="outline" size="md" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            Print
          </Button>
        </div>
      </div>
    </Modal>
  );
}
