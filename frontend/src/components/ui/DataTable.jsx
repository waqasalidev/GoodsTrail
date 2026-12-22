import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { SearchInput } from './SearchInput';
import { Pagination } from './Pagination';
import { EmptyState } from './EmptyState';

export function DataTable({
  columns,
  data = [],
  loading = false,
  emptyMessage = 'No records found.',
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  meta,
  onPageChange,
  actions,
}) {
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const av = a[sortKey] ?? '';
      const bv = b[sortKey] ?? '';
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortKey, sortDir]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 shadow-[0_2px_10px_rgba(16,33,63,0.03)] overflow-hidden">
      {(onSearchChange || actions) && (
        <div className="px-5 py-3.5 border-b border-[#E5EDF5] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {onSearchChange ? (
            <SearchInput
              value={search}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              className="w-full sm:w-72"
            />
          ) : (
            <div />
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable !== false && col.key !== 'actions' && handleSort(col.key)}
                  className={`px-3.5 sm:px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none whitespace-nowrap ${
                    col.sortable !== false && col.key !== 'actions' ? 'cursor-pointer hover:text-slate-800 dark:hover:text-slate-200' : ''
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {col.sortable !== false && col.key !== 'actions' && (
                      <ArrowUpDown
                        className={`w-3 h-3 transition-opacity ${
                          sortKey === col.key ? 'text-[#079FAD] opacity-100' : 'opacity-40'
                        }`}
                      />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-5 py-3.5">
                      <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyMessage} />
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => (
                <tr
                  key={row._id || row.id || idx}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className="px-3.5 sm:px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap"
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {meta && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          hasPrev={meta.hasPrev}
          hasNext={meta.hasNext}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
