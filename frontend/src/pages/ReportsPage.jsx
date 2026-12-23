import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Filter, RefreshCw, AlertCircle, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, getErrorMessage } from '../services/api';
import { Select, Input, DatePicker } from '../components/ui';

const REPORT_TABS = [
  { id: 'inventory', label: 'Inventory' },
  { id: 'stock-movements', label: 'Stock Movements' },
  { id: 'sales', label: 'Sales' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'warehouse', label: 'Warehouses' },
  { id: 'low-stock', label: 'Low Stock' },
  { id: 'expiry', label: 'Expiry' },
  { id: 'recalls', label: 'Recalls' },
  { id: 'valuation', label: 'Valuation' },
];

const formatLabel = (key) =>
  key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .trim();

const formatCell = (key, value) => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (
    typeof value === 'string' &&
    (key.toLowerCase().includes('date') || key === 'createdAt' || key === 'timestamp')
  ) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toLocaleDateString();
  }
  if (typeof value === 'number') {
    if (
      key.toLowerCase().includes('valuation') ||
      key.toLowerCase().includes('value') ||
      key.toLowerCase().includes('amount') ||
      key.toLowerCase().includes('cost')
    ) {
      return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return value.toLocaleString();
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState('inventory');
  const [warehouseId, setWarehouseId] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');

  const filterParams = useMemo(() => {
    const p = { limit: 100 };
    if (warehouseId) p.warehouseId = warehouseId;
    if (category.trim()) p.category = category.trim();
    if (startDate) p.startDate = startDate;
    if (endDate) p.endDate = endDate;
    return p;
  }, [warehouseId, category, startDate, endDate]);

  const { data: warehousesData } = useQuery({
    queryKey: ['warehouses', 'list-for-reports'],
    queryFn: async () => {
      const { data } = await api.get('/warehouses?limit=100');
      return data.data || [];
    },
  });

  const {
    data: reportData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['reports', activeTab, filterParams],
    queryFn: async () => {
      const { data } = await api.get(`/reports/${activeTab}`, { params: filterParams });
      return data;
    },
  });

  const handleExport = async (format) => {
    setExportError('');
    setExporting(format);
    try {
      const response = await api.get(`/reports/${activeTab}/export`, {
        params: { ...filterParams, format },
        responseType: 'blob',
      });
      const mime = format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8';
      const blob = new Blob([response.data], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `goodstrail-${activeTab}-report-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(getErrorMessage(err));
    } finally {
      setExporting('');
    }
  };

  const clearFilters = () => {
    setWarehouseId('');
    setCategory('');
    setStartDate('');
    setEndDate('');
  };

  const items = reportData?.data || [];
  const summary = reportData?.meta?.summary || {};

  const summaryCards = Object.entries(summary).filter(
    ([, val]) => typeof val === 'number' || typeof val === 'string'
  );

  const columns = useMemo(() => {
    if (!items.length) return [];
    return Object.keys(items[0]).filter((k) => k !== '_id');
  }, [items]);

  const chartConfig = useMemo(() => {
    if (!items.length) return null;
    const sample = items[0];
    const labelKey =
      ['productName', 'warehouseName', 'warehouseCode', 'orderNumber', 'batchNumber', 'recallNumber', 'type'].find(
        (k) => k in sample
      ) || columns[0];
    const valueKey =
      ['valuation', 'totalAmount', 'onHandQty', 'availableQuantity', 'availableQty', 'quantity', 'quarantinedQty'].find(
        (k) => typeof sample[k] === 'number'
      ) || columns.find((k) => typeof sample[k] === 'number');
    if (!labelKey || !valueKey) return null;
    const data = items.slice(0, 10).map((row) => ({
      name: String(row[labelKey] || 'N/A').slice(0, 18),
      value: Math.abs(Number(row[valueKey] || 0)),
    }));
    return { data, valueLabel: formatLabel(valueKey) };
  }, [items, columns]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#10213F] dark:text-slate-100">Reports &amp; Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time organization-scoped operational reports with CSV and PDF export.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={Boolean(exporting)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={Boolean(exporting)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50"
          >
            <FileText className="w-4 h-4" />
            {exporting === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Report Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5EDF5] dark:border-slate-800 pb-3">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-navy-900 text-white dark:bg-[#079FAD]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-[#E5EDF5] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Panel */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5" />
            Filters
          </div>
          {(warehouseId || category || startDate || endDate) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Warehouse</label>
            <Select
              aria-label="Filter report by warehouse"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
            >
              <option value="">All Warehouses</option>
              {(warehousesData || []).map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category</label>
            <Input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Electronics"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start Date</label>
            <DatePicker
              presets="manufacturing"
              placeholder="Start date..."
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End Date</label>
            <DatePicker
              presets="expiry"
              placeholder="End date..."
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm flex items-center justify-between">
          <span>{getErrorMessage(error)}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1 bg-rose-100 rounded-md text-xs font-semibold hover:bg-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 animate-pulse rounded-xl" />
            ))}
          </div>
          <div className="h-64 bg-slate-100 dark:bg-slate-800 animate-pulse rounded-xl" />
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          {summaryCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {summaryCards.map(([key, val]) => (
                <div key={key} className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-4">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    {formatLabel(key)}
                  </p>
                  <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums" title={String(val)}>
                    {formatCell(key, val)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Chart */}
          {chartConfig && chartConfig.data.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Top Records by {chartConfig.valueLabel}
                </h2>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartConfig.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#0f766e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Data Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5EDF5] dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {REPORT_TABS.find((t) => t.id === activeTab)?.label} Records
              </h2>
              <span className="text-xs text-slate-500">{items.length} rows shown</span>
            </div>
            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No matching records found for this report and filter combination.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-[#E5EDF5] dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 uppercase">
                    <tr>
                      {columns.map((col) => (
                        <th key={col} className="px-4 py-2.5 whitespace-nowrap font-semibold">
                          {formatLabel(col)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((row, idx) => (
                      <tr key={row._id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        {columns.map((col) => (
                          <td key={col} className="px-4 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-200">
                            {formatCell(col, row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
