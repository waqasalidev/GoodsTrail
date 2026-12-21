import { Modal } from './Modal';
import { Download, Printer } from 'lucide-react';
import { Button } from './Button';

export function QrModal({ open, onClose, title, qrData }) {
  if (!qrData) return null;

  return (
    <Modal open={open} onClose={onClose} title={title || 'GoodsTrail QR Label'} maxWidth="max-w-sm">
      <div className="flex flex-col items-center text-center gap-3">
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
          <img src={qrData.qrDataUrl} alt="QR Code" className="w-36 h-36 sm:w-44 sm:h-44 mx-auto" />
          {qrData.label && (
            <div className="mt-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-900 truncate max-w-[220px]">{qrData.label.title}</p>
              <p className="text-[11px] font-mono text-slate-500 truncate max-w-[220px]">{qrData.label.subtitle}</p>
            </div>
          )}
        </div>

        <p className="text-[11px] font-mono text-slate-500 break-all line-clamp-2 px-1">
          {qrData.qrPayload || qrData.qrUrl}
        </p>

        <div className="grid grid-cols-2 gap-2 w-full pt-1">
          <a
            href={qrData.qrDataUrl}
            download={`goodstrail-qr-${qrData.sku || qrData.batchNumber || 'label'}.png`}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-navy-900 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-navy-800 transition-colors"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download</span>
          </a>
          <Button variant="outline" size="md" className="w-full" onClick={() => window.print()}>
            <Printer className="w-4 h-4 shrink-0" />
            <span>Print</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
