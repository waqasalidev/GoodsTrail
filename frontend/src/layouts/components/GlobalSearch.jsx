import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

const QUICK_ROUTES = [
  { label: 'Dashboard', to: '/dashboard', group: 'Overview' },
  { label: 'Products', to: '/products', group: 'Catalog' },
  { label: 'Warehouses', to: '/warehouses', group: 'Network' },
  { label: 'Suppliers', to: '/suppliers', group: 'Network' },
  { label: 'Customers', to: '/customers', group: 'Network' },
  { label: 'Inventory & Ledger', to: '/inventory', group: 'Inventory' },
  { label: 'Batch Tracking', to: '/batches', group: 'Inventory' },
  { label: 'Purchase Orders', to: '/purchase-orders', group: 'Orders' },
  { label: 'Sales Orders', to: '/sales-orders', group: 'Orders' },
  { label: 'Stock Transfers', to: '/transfers', group: 'Orders' },
  { label: 'Batch Traceability', to: '/traceability', group: 'Compliance' },
  { label: 'Recalls', to: '/recalls', group: 'Compliance' },
  { label: 'Reports & Analytics', to: '/reports', group: 'Analytics' },
  { label: 'Employees & Roles', to: '/employees', group: 'Admin' },
  { label: 'Settings', to: '/settings', group: 'Admin' },
];

export function GlobalSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const matches = QUICK_ROUTES.filter((r) =>
    r.label.toLowerCase().includes(query.trim().toLowerCase())
  ).slice(0, 6);

  return (
    <div ref={wrapperRef} className="relative hidden md:block w-44 lg:w-56 xl:w-60 2xl:w-72 min-w-0">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Jump to module... (Ctrl+K)"
        className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
      />
      {open && (
        <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-50">
          {matches.length === 0 ? (
            <p className="px-4 py-2 text-xs text-slate-400">No matching modules.</p>
          ) : (
            matches.map((m) => (
              <button
                key={m.to}
                type="button"
                onClick={() => {
                  navigate(m.to);
                  setQuery('');
                  setOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">{m.label}</span>
                <span className="text-[11px] text-slate-400">{m.group}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
