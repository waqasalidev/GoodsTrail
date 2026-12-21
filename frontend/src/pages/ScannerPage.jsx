import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CameraOff, Flashlight, Search, Package, Layers, Warehouse } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Button, Input, Badge } from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function ScannerPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [result, setResult] = useState(null);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setHasTorch(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const performLookup = async (code) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setLookupError('');
    try {
      const { data } = await api.get(`/codes/lookup/${encodeURIComponent(trimmed)}`);
      setResult(data.data);
    } catch (err) {
      setResult(null);
      setLookupError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not available in this browser. Use manual code lookup below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.();
      if (caps?.torch) setHasTorch(true);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a'],
        });
        scanTimerRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const found = codes[0].rawValue;
              setManualCode(found);
              stopCamera();
              performLookup(found);
            }
          } catch {
            // ignore frame decode error
          }
        }, 400);
      } else {
        setCameraError(
          'Live camera preview active, but native BarcodeDetector is unsupported in this browser. Enter code manually below.'
        );
      }
    } catch {
      setCameraError('Camera permission denied or unavailable. Use manual code lookup below.');
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      // ignore if unsupported
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="QR &amp; Barcode Scanner"
        subtitle="Scan product barcodes, batch QR labels, or warehouse codes to inspect authorized records."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camera + Manual Input */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Camera &amp; Manual Lookup
            </h2>
            <div className="flex items-center gap-2">
              {cameraActive && hasTorch && (
                <Button variant="outline" size="sm" onClick={toggleTorch}>
                  <Flashlight className="w-4 h-4" />
                  {torchOn ? 'Torch Off' : 'Torch On'}
                </Button>
              )}
              {cameraActive ? (
                <Button variant="danger" size="sm" onClick={stopCamera}>
                  <CameraOff className="w-4 h-4" />
                  Stop Camera
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={startCamera}>
                  <Camera className="w-4 h-4" />
                  Start Camera
                </Button>
              )}
            </div>
          </div>

          {cameraActive && (
            <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            </div>
          )}

          {cameraError && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              performLookup(manualCode);
            }}
            className="flex gap-2"
          >
            <Input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Enter SKU, Barcode, Batch #, Warehouse Code, or goodstrail://..."
            />
            <Button type="submit" variant="accent" loading={loading}>
              <Search className="w-4 h-4" />
              Lookup
            </Button>
          </form>

          {lookupError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {lookupError}
            </div>
          )}
        </div>

        {/* Scan Result */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-4">
            Scan Result
          </h2>

          {!result ? (
            <p className="text-sm text-slate-400 py-12 text-center">
              Scan a QR code or enter a code to view authorized product, batch, or warehouse details.
            </p>
          ) : result.entityType === 'PRODUCT' ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <Package className="w-5 h-5 text-teal-600" />
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100">{result.product.name}</h3>
                    <p className="text-xs font-mono text-slate-500">
                      SKU: {result.product.sku}
                      {result.product.barcode ? ` · Barcode: ${result.product.barcode}` : ''}
                    </p>
                  </div>
                </div>
                <Badge status={result.product.status || 'ACTIVE'} />
              </div>
              <div className="text-xs text-slate-500">
                Category: <strong>{result.product.category}</strong> · Price: ${result.product.sellingPrice}
              </div>
              <Link to={`/products/${result.product._id}`}>
                <Button variant="outline" size="sm">Open Product Details</Button>
              </Link>
            </div>
          ) : result.entityType === 'BATCH' ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-teal-600" />
                  <div>
                    <h3 className="font-bold font-mono text-slate-900 dark:text-slate-100">{result.batch.batchNumber}</h3>
                    <p className="text-xs text-slate-500">{result.batch.productId?.name}</p>
                  </div>
                </div>
                <Badge status={result.batch.status} />
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p>Warehouse: <strong>{result.batch.warehouseId?.name}</strong></p>
                <p>Available: <strong>{result.batch.availableQuantity}</strong> / {result.batch.initialQuantity}</p>
                <p>Expiry: {result.batch.expiryDate ? new Date(result.batch.expiryDate).toLocaleDateString() : 'N/A'}</p>
              </div>
              <div className="flex gap-2">
                <Link to={`/batches/${result.batch._id}`}>
                  <Button variant="outline" size="sm">Batch Details</Button>
                </Link>
                <Link to={`/traceability?batchId=${result.batch._id}`}>
                  <Button variant="accent" size="sm">Traceability</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <Warehouse className="w-5 h-5 text-teal-600" />
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100">{result.warehouse.name}</h3>
                    <p className="text-xs font-mono text-slate-500">Code: {result.warehouse.code}</p>
                  </div>
                </div>
                <Badge status={result.warehouse.status || 'ACTIVE'} />
              </div>
              <Link to={`/warehouses/${result.warehouse._id}`}>
                <Button variant="outline" size="sm">Open Warehouse Details</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
