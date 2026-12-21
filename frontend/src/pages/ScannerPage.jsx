import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import jsQR from 'jsqr';
import { Camera, CameraOff, Flashlight, Search, Package, Layers, Warehouse, Upload } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Button, Input, Badge } from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function ScannerPage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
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

  const decodeFrameWithJsQr = (source, width, height) => {
    const canvas = canvasRef.current;
    if (!canvas || !width || !height) return null;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
    return decoded?.data || null;
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    setLookupError('');

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = objectUrl;
      });

      let found = decodeFrameWithJsQr(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
      if (!found && 'BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a'],
        });
        const codes = await detector.detect(img);
        found = codes?.[0]?.rawValue || null;
      }

      if (found) {
        setManualCode(found);
        performLookup(found);
      } else {
        setLookupError('No QR code or barcode could be detected in the uploaded image.');
      }
    } catch {
      setLookupError('Could not read the uploaded image file.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not available in this browser. Upload a QR image or use manual lookup below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.();
      if (caps?.torch) setHasTorch(true);

      const detector =
        'BarcodeDetector' in window
          ? new window.BarcodeDetector({
              formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a'],
            })
          : null;

      scanTimerRef.current = setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;

        try {
          const qrText = decodeFrameWithJsQr(video, video.videoWidth, video.videoHeight);
          if (qrText) {
            setManualCode(qrText);
            stopCamera();
            performLookup(qrText);
            return;
          }

          if (detector) {
            const codes = await detector.detect(video);
            if (codes.length > 0 && codes[0].rawValue) {
              const found = codes[0].rawValue;
              setManualCode(found);
              stopCamera();
              performLookup(found);
            }
          }
        } catch {
          // ignore frame decode error
        }
      }, 300);
    } catch {
      setCameraError('Camera permission denied or unavailable. Upload a QR image or use manual lookup below.');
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
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                aria-label="Upload QR code image"
              />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-4 h-4" />
                Scan Image
              </Button>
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

          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

          <div
            className={`rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center ${
              cameraActive ? 'block' : 'hidden'
            }`}
          >
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          </div>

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
