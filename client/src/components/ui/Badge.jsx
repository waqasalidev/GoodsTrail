const VARIANTS = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RECEIVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-700 border-slate-200',
  APPROVED: 'bg-teal-50 text-teal-700 border-teal-200',
  RESERVED: 'bg-teal-50 text-teal-700 border-teal-200',
  CONFIRMED: 'bg-sky-50 text-sky-700 border-sky-200',
  DISPATCHED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_TRANSIT: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SUBMITTED: 'bg-amber-50 text-amber-700 border-amber-200',
  REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  QUARANTINED: 'bg-amber-50 text-amber-800 border-amber-300',
  WARNING: 'bg-amber-50 text-amber-800 border-amber-300',
  DRAFT: 'bg-slate-100 text-slate-600 border-slate-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  EXPIRED: 'bg-rose-50 text-rose-700 border-rose-200',
  RECALLED: 'bg-rose-100 text-rose-800 border-rose-300',
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
  INITIATED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function Badge({ status, children, className = '' }) {
  const key = String(status || '').toUpperCase();
  const style = VARIANTS[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {children || status}
    </span>
  );
}
