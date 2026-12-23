import { useId } from 'react';

export function AuthSubmittingState({
  heading = 'Signing in to your workspace...',
  subheading = 'Verifying credentials & loading supply chain intelligence',
  fullPage = false,
}) {
  const uid = useId().replace(/:/g, '');
  const trailGradId = `gtTrailGrad-${uid}`;
  const cubeTopId = `gtCubeTop-${uid}`;
  const pathId = `goodsTrailPath-${uid}`;

  const content = (
    <div
      role="status"
      aria-live="polite"
      className="py-6 sm:py-8 px-4 flex flex-col items-center justify-center text-center space-y-5 animate-fade-in-up"
    >
      {/* GoodsTrail Animated Supply-Chain Visual (Orbital rings, curved trail, moving pulse, floating 3D cube) */}
      <div
        className={`relative flex items-center justify-center ${
          fullPage
            ? 'w-52 h-52 sm:w-64 sm:h-64 md:w-72 md:h-72'
            : 'w-44 h-44 sm:w-52 sm:h-52 rounded-2xl bg-gradient-to-br from-[#0B1B31] to-[#0E2A42] p-3 border border-teal-500/25 shadow-lg'
        }`}
      >
        <div className="absolute inset-2 rounded-full border border-teal-400/20 animate-[spin_26s_linear_infinite]" />
        <div className="absolute inset-8 rounded-full border border-dashed border-sky-400/25 animate-[spin_18s_linear_infinite_reverse]" />

        <svg viewBox="0 0 260 220" fill="none" className="w-full h-full relative z-10">
          <defs>
            <linearGradient id={trailGradId} x1="20" y1="180" x2="240" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#079FAD" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={cubeTopId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#079FAD" />
            </linearGradient>
          </defs>

          {/* Curved Supply Trail */}
          <path
            id={pathId}
            d="M28 168 C78 168, 84 110, 130 110 C176 110, 182 52, 232 52"
            stroke={`url(#${trailGradId})`}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="7 6"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="26"
              to="0"
              dur="1.6s"
              repeatCount="indefinite"
            />
          </path>

          {/* Origin Node */}
          <circle cx="28" cy="168" r="10" fill="#0B1B31" stroke="#2dd4bf" strokeWidth="2.5" />
          <circle cx="28" cy="168" r="4" fill="#2dd4bf" />

          {/* Destination Node */}
          <circle cx="232" cy="52" r="10" fill="#0B1B31" stroke="#38bdf8" strokeWidth="2.5" />
          <circle cx="232" cy="52" r="4" fill="#38bdf8" />

          {/* Moving Pulse Packet along Trail */}
          <circle r="5.5" fill="#5eead4">
            <animateMotion dur="2.8s" repeatCount="indefinite" rotate="auto">
              <mpath href={`#${pathId}`} />
            </animateMotion>
          </circle>

          {/* Floating Central GoodsTrail Isometric Cube */}
          <g className="animate-float-slow">
            <polygon
              points="130,68 166,88 130,108 94,88"
              fill={`url(#${cubeTopId})`}
              fillOpacity="0.92"
              stroke="#99f6e4"
              strokeWidth="1.5"
            />
            <polygon
              points="94,88 130,108 130,148 94,128"
              fill="#0e3a57"
              stroke="#38bdf8"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
            <polygon
              points="166,88 130,108 130,148 166,128"
              fill="#134e6f"
              stroke="#2dd4bf"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
          </g>
        </svg>
      </div>

      <div className="space-y-1.5 max-w-xs sm:max-w-sm">
        <h2
          className={`${
            fullPage ? 'text-2xl sm:text-3xl text-white' : 'text-xl text-[#0B1B31]'
          } font-extrabold tracking-tight`}
        >
          Goods<span className="text-[#16B8B0]">Trail</span>
        </h2>
        <p className={`text-sm sm:text-base font-medium ${fullPage ? 'text-slate-200' : 'text-slate-600'}`}>
          {heading}
        </p>
        <p className={`text-xs ${fullPage ? 'text-teal-300/80' : 'text-slate-400'}`}>{subheading}</p>
      </div>

      <div className={`w-48 sm:w-56 h-1.5 rounded-full overflow-hidden ${fullPage ? 'bg-white/10' : 'bg-slate-100'}`}>
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#079FAD] via-[#16B8B0] to-sky-400 animate-[pulse_1s_ease-in-out_infinite] translate-x-1/2" />
      </div>
    </div>
  );

  if (fullPage) {
    return (
      <div className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden overscroll-none bg-gradient-to-br from-[#071324] via-[#0B1B31] to-[#0E2A42] flex items-center justify-center p-4 sm:p-6">
        <div className="pointer-events-none absolute -top-28 -left-24 w-72 sm:w-96 h-72 sm:h-96 rounded-full bg-teal-500/15 blur-3xl animate-pulse-glow" />
        <div className="pointer-events-none absolute -bottom-28 -right-24 w-80 sm:w-[28rem] h-80 sm:h-[28rem] rounded-full bg-teal-600/15 blur-3xl animate-float-slow" />
        <div className="relative z-10 w-full flex justify-center">{content}</div>
      </div>
    );
  }

  return content;
}
