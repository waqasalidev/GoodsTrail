import { useRef, useState } from 'react';
import { Upload, Trash2, RefreshCw, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { resolveImageUrl } from '../../utils/formatters';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function ProductImageUpload({
  imageUrl,
  onUploaded,
  onRemove,
  onUploadingChange,
  entityId = '',
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    setError('');

    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Unsupported format. Please select a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('Image exceeds the 5 MB size limit.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entityType', 'product');
    formData.append('isPrivate', 'false');
    if (entityId) formData.append('entityId', entityId);

    setUploading(true);
    onUploadingChange?.(true);
    setProgress(10);
    setPreviewError(false);

    try {
      const res = await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.min(95, Math.round((evt.loaded * 100) / evt.total)));
          }
        },
      });
      const record = res.data.data;
      const resolved = record.publicUrl || `/api/v1/public/store/images/${record._id}`;
      setProgress(100);
      onUploaded?.({ imageUrl: resolved, imageFileId: record._id, record });
    } catch (err) {
      setError(getErrorMessage(err));
      setProgress(0);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const displaySrc = resolveImageUrl(imageUrl);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
        data-testid="product-image-input"
      />

      {displaySrc && !previewError ? (
        <div className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40">
          <img
            src={displaySrc}
            alt="Product preview"
            onError={() => setPreviewError(true)}
            className="w-20 h-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
              Product image ready
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Replace
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setError('');
                  setPreviewError(false);
                  onRemove?.();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 bg-slate-50/50 dark:bg-slate-800/30 transition-colors flex flex-col items-center justify-center gap-1.5 text-center disabled:opacity-50"
        >
          <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-600 flex items-center justify-center">
            {uploading ? <Upload className="w-4 h-4 animate-bounce" /> : <ImageIcon className="w-4 h-4" />}
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {uploading ? 'Uploading product image...' : 'Click or drag & drop to upload product image'}
          </p>
          <p className="text-[11px] text-slate-400">JPG, JPEG, PNG, or WebP (max 5 MB)</p>
        </button>
      )}

      {uploading && (
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-teal-600 h-1.5 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
