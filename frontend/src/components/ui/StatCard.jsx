export function StatCard({ title, value, subtitle, icon: Icon, trend, accent = 'teal' }) {
  const accents = {
    teal: 'bg-teal-50 text-teal-600',
    navy: 'bg-slate-100 text-slate-800',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">{value}</p>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg ${accents[accent] || accents.teal}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {trend && <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">{trend}</div>}
    </div>
  );
}
