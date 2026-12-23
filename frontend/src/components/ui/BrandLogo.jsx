import { useId } from 'react';

export function BrandLogo({ size = 'md', showText = false, subtitle = '', light = true }) {
  const gradId = useId();
  const dim =
    size === 'xl'
      ? 'w-12 h-12'
      : size === 'lg'
      ? 'w-10 h-10'
      : size === 'sm'
      ? 'w-7 h-7'
      : 'w-8 h-8';

  const titleSize = size === 'xl' || size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <div className={`inline-flex items-center gap-2.5 group select-none min-w-0 max-w-full ${showText ? '' : 'shrink-0'}`}>
      <div
        className={`${dim} rounded-xl bg-navy-900 border border-teal-500/35 flex items-center justify-center shrink-0 p-1 shadow-sm transition-all duration-300 group-hover:scale-105 group-hover:rotate-1 group-hover:border-teal-400/70 group-hover:shadow-teal-500/20 group-hover:shadow-md`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          <defs>
            <linearGradient id={gradId} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
          </defs>
          <path
            d="M20 18L32 12L44 18V30L32 36L20 30V18Z"
            stroke={`url(#${gradId})`}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <path
            d="M20 18L32 24L44 18M32 24V36"
            stroke={`url(#${gradId})`}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 45C21 45 24 39 32 39C40 39 42 47 49 47"
            stroke="#2dd4bf"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="4 3"
          />
          <circle cx="15" cy="45" r="3.6" fill="#2dd4bf" />
          <circle cx="49" cy="47" r="3.8" fill="#14b8a6" />
        </svg>
      </div>
      {showText && (
        <div className="min-w-0">
          <span
            className={`font-bold tracking-tight ${titleSize} block truncate ${
              light ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            Goods<span className="text-teal-500">Trail</span>
          </span>
          {subtitle && (
            <p className="text-[9.5px] text-teal-400 uppercase tracking-wide leading-tight">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
