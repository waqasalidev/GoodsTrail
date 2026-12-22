import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoDate(val) {
  if (!val || typeof val !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim());
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDisplayDate(val) {
  const d = parseIsoDate(val);
  if (!d) return '';
  return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function DatePicker({
  value = '',
  onChange,
  placeholder = 'Select date...',
  presets = 'expiry',
  disabled = false,
  className = '',
  ariaLabel,
}) {
  const parsed = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => (parsed || new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parsed || new Date()).getMonth());
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 280 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [parsed]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 288;
    const popH = 340;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= popH || spaceBelow >= rect.top
      ? Math.min(window.innerHeight - popH - 8, rect.bottom + 6)
      : Math.max(8, rect.top - popH - 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
    setCoords({ top, left, width: popW });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();
    const onDocClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const emitChange = (nextVal) => {
    onChange?.({ target: { value: nextVal } });
    setOpen(false);
  };

  const todayIso = toIsoDate(new Date());

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = firstDay - 1; i >= 0; i -= 1) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: true });
    }
    while (cells.length < 42) {
      const nextDay = cells.length - (firstDay + daysInMonth) + 1;
      const d = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const quickButtons = presets === 'manufacturing'
    ? [
        { label: 'Today', daysOffset: 0 },
        { label: '-30d', daysOffset: -30 },
        { label: '-6m', monthsOffset: -6 },
      ]
    : [
        { label: 'Today', daysOffset: 0 },
        { label: '+3m', monthsOffset: 3 },
        { label: '+6m', monthsOffset: 6 },
        { label: '+1y', monthsOffset: 12 },
      ];

  const applyQuick = (item) => {
    const d = new Date();
    if (item.daysOffset) d.setDate(d.getDate() + item.daysOffset);
    if (item.monthsOffset) d.setMonth(d.getMonth() + item.monthsOffset);
    emitChange(toIsoDate(d));
  };

  const display = formatDisplayDate(value);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-all ${
          open
            ? 'border-[#079FAD] ring-2 ring-[#079FAD]/20'
            : 'border-[#E5EDF5] dark:border-slate-700 hover:border-[#079FAD]/60'
        } bg-white dark:bg-slate-900 text-[#10213F] dark:text-slate-100 disabled:opacity-50`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarIcon className="w-4 h-4 text-[#079FAD] shrink-0" />
          <span className={`truncate ${display ? 'font-medium' : 'text-slate-400'}`}>
            {display || placeholder}
          </span>
        </span>
        {value && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.({ target: { value: '' } });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                onChange?.({ target: { value: '' } });
              }
            }}
            className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          style={{ top: coords.top, left: coords.left, width: coords.width }}
          className="fixed z-[90] rounded-2xl border border-[#E5EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-950/20 p-3.5 select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#10213F] dark:text-slate-100">
              <span>{MONTHS[viewMonth]}</span>
              <span className="text-[#079FAD]">{viewYear}</span>
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 py-1"
              >
                {w}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((cell) => {
              const isSelected = value === cell.iso;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => emitChange(cell.iso)}
                  className={`h-8 w-full rounded-lg text-xs font-medium transition-all flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#079FAD] text-white font-bold shadow-sm'
                      : isToday
                      ? 'ring-1 ring-[#079FAD] text-[#079FAD] font-bold hover:bg-[#079FAD]/10'
                      : cell.inMonth
                      ? 'text-[#10213F] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Quick presets */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 flex-wrap">
              {quickButtons.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => applyQuick(q)}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#F3F7FC] dark:bg-slate-800 text-[#10213F] dark:text-slate-200 hover:bg-[#079FAD] hover:text-white transition-colors"
                >
                  {q.label}
                </button>
              ))}
            </div>
            {value && (
              <button
                type="button"
                onClick={() => emitChange('')}
                className="px-2 py-1 rounded-md text-[11px] font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
