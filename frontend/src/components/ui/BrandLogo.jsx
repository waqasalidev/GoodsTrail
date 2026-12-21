export function BrandLogo({ size = 'md', showText = false, subtitle = '', light = true }) {
  const dim = size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';

  return (
    <div className="inline-flex items-center gap-2.5 group select-none">
      <div
        className={`${dim} rounded-xl bg-navy-900 border border-teal-500/30 flex items-center justify-center shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:border-teal-400/60`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-5/6 h-5/6">
          <defs>
            <linearGradient id="inventraLogoGrad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
          </defs>
          <path
            d="M32 12L50 22V42L32 52L14 42V22L32 12Z"
            stroke="url(#inventraLogoGrad)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M14 22L32 32L50 22M32 32V52"
            stroke="url(#inventraLogoGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="3.8" fill="#2dd4bf" />
        </svg>
      </div>
      {showText && (
        <div className="min-w-0">
          <span
            className={`font-semibold tracking-tight text-base block truncate ${
              light ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            Inventra
          </span>
          {subtitle && (
            <p className="text-[10px] text-teal-400 uppercase tracking-wider truncate">{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
