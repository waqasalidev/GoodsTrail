import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

function extractOptions(children) {
  const list = [];
  Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      list.push(...extractOptions(child));
      return;
    }
    if (isValidElement(child)) {
      if (child.type === 'option') {
        const val = child.props.value !== undefined ? String(child.props.value) : String(child.props.children ?? '');
        const label =
          typeof child.props.children === 'string' || typeof child.props.children === 'number'
            ? String(child.props.children)
            : Children.toArray(child.props.children).join('');
        list.push({
          value: val,
          label: label || val,
          disabled: Boolean(child.props.disabled),
        });
      } else if (child.props?.children) {
        list.push(...extractOptions(child.props.children));
      }
    }
  });
  return list;
}

export function Select({
  className = '',
  error = false,
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  required,
  ...props
}) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 200, openUp: false });
  const [internalVal, setInternalVal] = useState(defaultValue !== undefined ? String(defaultValue) : '');

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value ?? '') : internalVal;

  const options = useMemo(() => extractOptions(children), [children]);
  const selectedOption = options.find((o) => o.value === currentValue) || options[0];

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(options.length * 40 + 16, 256);
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const menuWidth = Math.max(rect.width, 168);
    const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
    const left = Math.min(Math.max(12, rect.left), maxLeft);
    const top = openUp ? Math.max(12, rect.top - Math.min(estimatedHeight, spaceAbove - 12) - 6) : rect.bottom + 6;

    setPos({ top, left, width: Math.min(menuWidth, window.innerWidth - 24), openUp });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();

    const onClickOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };

    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, options.length]);

  const handleSelect = (nextVal) => {
    if (!isControlled) setInternalVal(nextVal);
    onChange?.({ target: { value: nextVal, name } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const enabled = options.filter((o) => !o.disabled);
        if (!enabled.length) return;
        const idx = enabled.findIndex((o) => o.value === currentValue);
        const nextIdx =
          e.key === 'ArrowDown'
            ? (idx + 1) % enabled.length
            : (idx - 1 + enabled.length) % enabled.length;
        handleSelect(enabled[nextIdx].value);
      }
    }
  };

  return (
    <div className="relative w-full min-w-0">
      {/* Hidden native select kept synced for accessibility labels and automated testing */}
      <select
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        value={currentValue}
        onChange={(e) => {
          if (!isControlled) setInternalVal(e.target.value);
          onChange?.(e);
        }}
        tabIndex={-1}
        className="sr-only"
        {...props}
      >
        {children}
      </select>

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full h-10 flex items-center justify-between gap-2 pl-3.5 pr-3 py-2 text-sm text-left rounded-lg border bg-white text-[#10213F] dark:bg-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#079FAD]/20 focus:border-[#079FAD] disabled:opacity-50 disabled:cursor-not-allowed ${
          error
            ? 'border-[#DC5252] focus:border-[#DC5252] focus:ring-[#DC5252]/20'
            : open
            ? 'border-[#079FAD] ring-2 ring-[#079FAD]/20'
            : 'border-[#E5EDF5] dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        } ${className}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : 'Select...'}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#079FAD]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{ top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px` }}
            className={`fixed z-[120] rounded-xl bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-700 shadow-[0_14px_34px_rgba(11,27,49,0.16)] py-1.5 max-h-60 overflow-y-auto overscroll-contain animate-scale-in ${
              pos.openUp ? 'origin-bottom' : 'origin-top'
            }`}
          >
            {options.length === 0 ? (
              <div className="px-3.5 py-2 text-xs text-[#64748B]">No options available</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === currentValue;
                return (
                  <button
                    key={`${opt.value}-${opt.label}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => !opt.disabled && handleSelect(opt.value)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm text-left transition-colors ${
                      opt.disabled
                        ? 'opacity-45 cursor-not-allowed text-slate-400'
                        : isSelected
                        ? 'bg-[#079FAD]/10 text-[#079FAD] dark:text-[#16B8B0] font-semibold'
                        : 'text-[#10213F] dark:text-slate-200 hover:bg-[#F3F7FC] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-[#079FAD] dark:text-[#16B8B0]" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
