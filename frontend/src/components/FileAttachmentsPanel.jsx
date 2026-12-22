import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { Upload, Download, Trash2, FileIcon, Lock } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { Select } from './ui/Select';

const ENTITY_TYPES = [
  { value: 'general', label: 'General Document' },
  { value: 'organization', label: 'Organization Logo / Legal' },
  { value: 'product', label: 'Product Image / Spec' },
  { value: 'supplier', label: 'Supplier Document' },
  { value: 'purchase_order', label: 'Purchase Order Attachment' },
  { value: 'sales_order', label: 'Sales Order Attachment' },
  { value: 'batch', label: 'Batch Certificate' },
  { value: 'recall', label: 'Recall Evidence' },
];

export function FileAttachmentsPanel({ defaultEntityType = 'general', entityId = '' }) {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const [entityType, setEntityType] = useState(defaultEntityType);
  const [uploading, setUploading] = useState(false);

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['files', entityType, entityId],
    queryFn: async () => {
      const params = {};
      if (entityType) params.entityType = entityType;
      if (entityId) params.entityId = entityId;
      const { data } = await api.get('/files', { params });
      return data.data || [];
    },
  });

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      if (entityId) formData.append('entityId', entityId);

      await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      dispatch(addToast({ type: 'success', message: `Uploaded ${file.name}` }));
      queryClient.invalidateQueries({ queryKey: ['files'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (file) => {
    try {
      const res = await api.get(`/files/${file._id}/download`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: file.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleDelete = async (fileId) => {
    try {
      await api.delete(`/files/${fileId}`);
      dispatch(addToast({ type: 'success', message: 'File deleted' }));
      queryClient.invalidateQueries({ queryKey: ['files'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#10213F] dark:text-slate-100">File Attachments</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Allowed: JPG, PNG, WEBP, PDF, CSV, XLSX (max 5MB). SVG &amp; executables are blocked.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="w-full sm:w-56">
            <Select
              aria-label="Attachment category"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
            >
              {ENTITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <label className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-navy-900 dark:bg-[#079FAD] text-white text-sm font-medium rounded-lg hover:bg-navy-800 dark:hover:bg-[#068491] cursor-pointer shrink-0 transition-colors">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
            <input
              type="file"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
              accept=".jpg,.jpeg,.png,.webp,.pdf,.csv,.xlsx"
            />
          </label>
        </div>
      </div>

      {isLoading ? (
        <div className="h-28 bg-slate-100 dark:bg-slate-800 animate-pulse rounded-lg" />
      ) : files.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-[#E5EDF5] dark:border-slate-700 rounded-lg text-sm text-[#64748B] dark:text-slate-400">
          No attachments uploaded for this category yet.
        </div>
      ) : (
        <div className="divide-y divide-[#E5EDF5] dark:divide-slate-800 border border-[#E5EDF5] dark:border-slate-800 rounded-lg overflow-hidden">
          {files.map((f) => (
            <div
              key={f._id}
              className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-3 text-sm hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileIcon className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-[#10213F] dark:text-slate-100 truncate flex items-center gap-1.5">
                    <span className="truncate">{f.originalName}</span>
                    {f.isPrivate && <Lock className="w-3 h-3 text-slate-400 shrink-0" title="Private tenant file" />}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                    {(f.sizeBytes / 1024).toFixed(1)} KB • {f.provider} • {new Date(f.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(f)}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(f._id)}
                  className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition-colors"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
