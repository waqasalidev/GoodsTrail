import { useId } from 'react';

export function AuthSubmittingState({
  heading = 'Signing in to your workspace...',
  subheading = 'Verifying credentials & loading supply chain intelligence',
  fullPage = false,
}) {
  const gradId = useId();

  const content = (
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
          50% { transform: translateY(-4px); }
        }
        @keyframes gtNodePulse {
          0%, 100% { opacity: 0.65; transform: scale(0.92); }
          50% { opacity: 1; transform: scale(1.16); }
        }
      `}</style>

      <div
        className={`${
          fullPage ? 'w-24 h-24 rounded-3xl p-3' : 'w-20 h-20 rounded-2xl p-2.5'
        } bg-[#0B1B31] border border-teal-500/40 shadow-2xl shadow-teal-500/25 flex items-center justify-center`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          <defs>
            <linearGradient id={gradId} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
          </defs>
          <g style={{ animation: 'gtCubeFloat 1.8s ease-in-out infinite' }}>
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
        <h2
          className={`${
            fullPage ? 'text-2xl sm:text-3xl text-white' : 'text-xl text-[#0B1B31]'
          } font-extrabold tracking-tight`}
        >
          Goods<span className="text-[#16B8B0]">Trail</span>
        </h2>
        <p className={`text-sm font-medium ${fullPage ? 'text-slate-200' : 'text-slate-600'}`}>
          {heading}
        </p>
        <p className={`text-xs ${fullPage ? 'text-teal-300/80' : 'text-slate-400'}`}>{subheading}</p>
      </div>

      <div className={`w-48 h-1.5 rounded-full overflow-hidden ${fullPage ? 'bg-white/10' : 'bg-slate-100'}`}>
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#079FAD] via-[#16B8B0] to-sky-400 animate-[pulse_1s_ease-in-out_infinite] translate-x-1/2" />
      </div>
    </div>
  );

  if (fullPage) {
    return (
      <div className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden overscroll-none bg-gradient-to-br from-[#071324] via-[#0B1B31] to-[#0E2A42] flex items-center justify-center p-6">
        <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl animate-pulse-glow" />
        <div className="pointer-events-none absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-teal-600/15 blur-3xl animate-float-slow" />
        <div className="relative z-10">{content}</div>
      </div>
    );
  }

  return content;
}
