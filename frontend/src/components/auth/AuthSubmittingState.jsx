export function AuthSubmittingState({
  heading = 'Signing in to your workspace...',
  subheading = 'Verifying credentials & loading supply chain intelligence',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-5 animate-fade-in-up"
    >
      <style>{`
        @keyframes gtDashFlow {
          to { stroke-dashoffset: -28; }
        }
        @keyframes gtCubeFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes gtNodePulse {
          0%, 100% { opacity: 0.65; transform: scale(0.92); }
          50% { opacity: 1; transform: scale(1.15); }
        }
      `}</style>

      <div className="w-20 h-20 rounded-2xl bg-[#0B1B31] border border-teal-500/40 shadow-xl shadow-teal-500/20 flex items-center justify-center p-2.5">
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          <defs>
            <linearGradient id="gtAuthLogoGrad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
          </defs>
          <g style={{ animation: 'gtCubeFloat 1.8s ease-in-out infinite' }}>
            <path
              d="M20 18L32 12L44 18V30L32 36L20 30V18Z"
              stroke="url(#gtAuthLogoGrad)"
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            <path
              d="M20 18L32 24L44 18M32 24V36"
              stroke="url(#gtAuthLogoGrad)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <path
            d="M15 45C21 45 24 39 32 39C40 39 42 47 49 47"
            stroke="#2dd4bf"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="4 3"
            style={{ animation: 'gtDashFlow 1.1s linear infinite' }}
          />
          <circle
            cx="15"
            cy="45"
            r="3.6"
            fill="#2dd4bf"
            style={{ transformOrigin: '15px 45px', animation: 'gtNodePulse 1.4s ease-in-out infinite' }}
          />
          <circle
            cx="49"
            cy="47"
            r="3.8"
            fill="#14b8a6"
            style={{ transformOrigin: '49px 47px', animation: 'gtNodePulse 1.4s ease-in-out 0.7s infinite' }}
          />
        </svg>
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl font-extrabold tracking-tight text-[#0B1B31]">
          Goods<span className="text-[#079FAD]">Trail</span>
        </h2>
        <p className="text-sm font-medium text-slate-600">{heading}</p>
        <p className="text-[11px] text-slate-400">{subheading}</p>
      </div>
    </div>
  );
}
